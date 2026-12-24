// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from './route';

const AUTHORIZATION_URL = 'https://auth.openai.com/api/accounts/authorize?state=un-state';
const sent: { path: string; body: unknown }[] = [];
let answer: () => Promise<Response>;

beforeEach(() => {
  vi.stubEnv('API_URL', 'http://backend:3001');
  answer = async () => Response.json({ authorizationUrl: AUTHORIZATION_URL });
  vi.stubGlobal('fetch', async (request: Request) => {
    sent.push({ path: new URL(request.url).pathname, body: await request.json() });
    return answer();
  });
});

afterEach(() => {
  sent.length = 0;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function press(headers: Record<string, string> = {}, fields: Record<string, string> = {}) {
  return POST(
    // En el contenedor, Next arma la URL con el nombre del servidor y no con el que abrió el navegador.
    new Request('http://0.0.0.0:3000/account/llm/chatgpt/login', {
      method: 'POST',
      headers: { host: 'localhost:3100', origin: 'http://localhost:3100', 'sec-fetch-site': 'same-origin', ...headers },
      body: new URLSearchParams(fields),
    }),
  );
}

describe('Botón «Continuar con ChatGPT»', () => {
  it('lleva a la página de OpenAI, y le dice al back desde dónde se abrió la app', async () => {
    const response = await press();

    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe(AUTHORIZATION_URL);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('referrer-policy')).toBe('no-referrer');
    expect(await response.text()).toBe('');
    expect(sent).toEqual([
      { path: '/api/llm/chatgpt/login', body: { origin: 'http://localhost:3100', newAccount: false } },
    ]);
  });

  it('puede entrar con otra cuenta', async () => {
    await press({}, { newAccount: 'true' });

    expect(sent[0]!.body).toMatchObject({ newAccount: true });
  });

  it.each([
    ['otro sitio', { 'sec-fetch-site': 'cross-site' }],
    ['otro puerto de la máquina', { 'sec-fetch-site': 'same-site' }],
    ['otro origen, en un navegador sin Sec-Fetch-Site', { 'sec-fetch-site': '', origin: 'http://127.0.0.1:8080' }],
    ['un nombre que apunta a esta máquina', { host: 'ajeno.example:3000', origin: 'http://ajeno.example:3000' }],
  ])('desde %s no empieza nada', async (_, headers) => {
    expect((await press(headers)).status).toBe(403);
    expect(sent).toEqual([]);
  });

  it.each([
    ['contesta con un error', async () => Response.json({ code: 'internal_error' }, { status: 500 })],
    ['no contesta', () => Promise.reject(new TypeError('fetch failed'))],
  ])('si el back %s, vuelve a la pantalla y lo dice', async (_, failing) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    answer = failing;

    const response = await press();

    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe('/account/llm?login=not_started');
  });
});
