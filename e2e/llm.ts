import { createServer } from 'node:net';
import { expect, test as base } from './fixtures';

/** Las contesta `fake-anthropic.mjs`, según lo que dice cada una. */
export const KEYS = {
  valid: 'sk-ant-e2e-valid-not-a-real-key-A1b2',
  invalid: 'sk-ant-e2e-wrong-not-a-real-key-Z9y8',
  slow: 'sk-ant-e2e-slow-not-a-real-key-Q7w6',
  /** El proveedor corta la conexión sin contestar. */
  down: 'sk-ant-e2e-down-not-a-real-key-D3f4',
};

const API_URL = process.env.E2E_API_URL;
/** El `ANTHROPIC_API_URL` con el que corre el back. `scripts/stack.sh` lo lee del contenedor. */
const PROVIDER_URL = process.env.E2E_ANTHROPIC_API_URL ?? '';
/** Lo mismo con ChatGPT: por acá entra el navegador, y además lo manejan los tests. */
export const OPENAI_URL = process.env.E2E_OPENAI_AUTH_URL ?? '';
const LOCAL = /^http:\/\/(127\.0\.0\.1|localhost):\d+\/?$/;
const LOCK_PORT = 47_326;

/** Sin los proveedores falsos, el back les mandaría estos pedidos a Claude y a OpenAI de verdad. */
function requireFakeProviders() {
  if (!LOCAL.test(OPENAI_URL) || process.env.E2E_OPENAI_API_URL !== OPENAI_URL) {
    throw new Error(
      `El back no apunta al OpenAI falso (E2E_OPENAI_AUTH_URL es «${OPENAI_URL}» y E2E_OPENAI_API_URL es ` +
        `«${process.env.E2E_OPENAI_API_URL ?? ''}»): estos recorridos no corren contra OpenAI. Usá \`npm run stack\`, o ` +
        'sin Docker levantá `node e2e/fake-openai.mjs` y el back con OPENAI_AUTH_URL y OPENAI_API_URL en ' +
        'http://127.0.0.1:4011, y pasá esos mismos valores en E2E_OPENAI_AUTH_URL y E2E_OPENAI_API_URL.',
    );
  }
  if (LOCAL.test(PROVIDER_URL)) return;
  throw new Error(
    `El back no apunta al proveedor falso (E2E_ANTHROPIC_API_URL es «${PROVIDER_URL}»): estos recorridos no corren ` +
      'contra la API de Claude. Usá `npm run stack`, o sin Docker levantá `node e2e/fake-anthropic.mjs` y el back con ' +
      'ANTHROPIC_API_URL=http://127.0.0.1:4010, y pasá ese mismo valor en E2E_ANTHROPIC_API_URL.',
  );
}

/** La cuenta local tiene una sola configuración y los cuatro proyectos corren a la vez: un puerto hace de turno. */
async function takeTurn(): Promise<() => Promise<void>> {
  for (;;) {
    const server = createServer();
    const taken = await new Promise<boolean>((resolve) => {
      server.once('error', () => resolve(false));
      server.listen(LOCK_PORT, '127.0.0.1', () => resolve(true));
    });
    if (taken) return () => new Promise((resolve) => server.close(() => resolve()));
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
}

export interface LlmConfiguration {
  /** Deja Claude configurado, funcionando salvo que la key sea otra. */
  configure: (key?: string) => Promise<void>;
  /** Cambia el OpenAI falso: que venzan las sesiones, que el plan no se pueda usar, o cuántas sesiones quedan. */
  openAi: (
    command: 'expire' | 'mode?mode=ok' | 'mode?mode=quota' | 'mode?mode=ineligible' | 'sessions',
  ) => Promise<unknown>;
  /** Contesta el pedido de la oferta que dice `hold-<id>`. */
  release: (id: string) => Promise<void>;
  /** Cómo está ese pedido visto desde el proveedor: `waiting`, `answered` o `cancelled`. */
  statusOf: (id: string) => Promise<string | null>;
}

/** Da el turno para cambiar la configuración del LLM: el test arranca sin ninguna y al terminar se borra. */
export const test = base.extend<{ llm: LlmConfiguration }>({
  llm: [
    async ({ playwright }, use) => {
      test.skip(!API_URL, 'Reemplaza la configuración del LLM: corre solo con `npm run stack`');
      requireFakeProviders();
      const release = await takeTurn();
      const api = await playwright.request.newContext();
      const url = `${API_URL}/api/llm/settings`;
      const extract = async (text: string) => {
        const data = { text, today: '2026-12-23' };
        const response = await api.post(`${API_URL}/api/job-postings/extraction`, { data });
        await expect(response).toBeOK();
        return (await response.json()) as { company: string | null };
      };
      const reset = async () => {
        await api.delete(url);
        await api.delete(`${API_URL}/api/llm/chatgpt`);
        await api.delete(`${API_URL}/api/llm/chatgpt/login`);
        await api.post(`${OPENAI_URL}/e2e/mode?mode=ok`);
        await api.post(`${OPENAI_URL}/e2e/forget`);
      };
      try {
        await reset();
        await use({
          configure: async (apiKey = KEYS.valid) => {
            const data = { provider: 'anthropic', model: 'claude-test-large', apiKey };
            await expect(await api.put(url, { data })).toBeOK();
          },
          openAi: async (command) => (await api.post(`${OPENAI_URL}/e2e/${command}`)).json(),
          release: async (id) => void (await extract(`release-${id}`)),
          statusOf: async (id) => (await extract(`status-${id}: waiting, answered, cancelled, unknown`)).company,
        });
        await reset();
      } finally {
        await api.dispose();
        await release();
      }
    },
    { timeout: 480_000 },
  ],
});
