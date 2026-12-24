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
const LOCK_PORT = 47_326;

/** Sin el proveedor falso, el back le mandaría estos pedidos a la API de Claude de verdad. */
function requireFakeProvider() {
  if (/^http:\/\/(127\.0\.0\.1|localhost):\d+\/?$/.test(PROVIDER_URL)) return;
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
      requireFakeProvider();
      const release = await takeTurn();
      const api = await playwright.request.newContext();
      const url = `${API_URL}/api/llm/settings`;
      const extract = async (text: string) => {
        const data = { text, today: '2026-12-23' };
        const response = await api.post(`${API_URL}/api/job-postings/extraction`, { data });
        await expect(response).toBeOK();
        return (await response.json()) as { company: string | null };
      };
      try {
        await api.delete(url);
        await use({
          configure: async (apiKey = KEYS.valid) => {
            const data = { provider: 'anthropic', model: 'claude-test-large', apiKey };
            await expect(await api.put(url, { data })).toBeOK();
          },
          release: async (id) => void (await extract(`release-${id}`)),
          statusOf: async (id) => (await extract(`status-${id}: waiting, answered, cancelled, unknown`)).company,
        });
        await api.delete(url);
      } finally {
        await api.dispose();
        await release();
      }
    },
    { timeout: 480_000 },
  ],
});
