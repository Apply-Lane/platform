import { createServer } from 'node:net';
import { expect, test as base } from './fixtures';

/** Las contesta `fake-anthropic.mjs`, según lo que dice cada una. */
export const KEYS = {
  valid: 'sk-ant-e2e-valid-not-a-real-key-A1b2',
  invalid: 'sk-ant-e2e-wrong-not-a-real-key-Z9y8',
  slow: 'sk-ant-e2e-slow-not-a-real-key-Q7w6',
};

const API_URL = process.env.E2E_API_URL;
const LOCK_PORT = 47_326;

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
  /** Deja Claude configurado y funcionando. */
  configure: () => Promise<void>;
}

/** Da el turno para cambiar la configuración del LLM: el test arranca sin ninguna y al terminar se borra. */
export const test = base.extend<{ llm: LlmConfiguration }>({
  llm: [
    async ({ playwright }, use) => {
      test.skip(!API_URL, 'Reemplaza la configuración del LLM: corre solo con `npm run stack`');
      const release = await takeTurn();
      const api = await playwright.request.newContext();
      const url = `${API_URL}/api/llm/settings`;
      try {
        await api.delete(url);
        await use({
          configure: async () => {
            const data = { provider: 'anthropic', model: 'claude-test-large', apiKey: KEYS.valid };
            await expect(await api.put(url, { data })).toBeOK();
          },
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
