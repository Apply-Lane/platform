// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import config from '../../../../next.config';
import { GET } from './route';

const SECRETS = { code: 'un-code', state: 'un-state' };
const sent: { url: string; body: unknown }[] = [];
let answer: () => Promise<Response>;

beforeEach(() => {
  vi.stubEnv('API_URL', 'http://backend:3001');
  answer = async () => Response.json({ outcome: 'connected', origin: 'http://localhost:3100' });
  vi.stubGlobal('fetch', async (request: Request) => {
    sent.push({ url: request.url, body: await request.json() });
    return answer();
  });
});

afterEach(() => {
  sent.length = 0;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const PATH = '/auth/chatgpt/callback';
const comeBack = (query: Record<string, string>) =>
  GET(
    new Request(`http://0.0.0.0:3000${PATH}?${new URLSearchParams(query)}`, {
      headers: { host: '127.0.0.1:3100', 'sec-fetch-site': 'cross-site' },
    }),
  );

describe('La vuelta de ChatGPT', () => {
  it('le pasa al back lo que mandó OpenAI y sigue en una URL limpia, donde se había abierto la app', async () => {
    const response = await comeBack({
      ...SECRETS,
      client_id: 'oaiapp_1',
      iss: 'https://auth.openai.com',
      scope: 'openid',
    });

    expect(sent).toEqual([
      {
        url: 'http://backend:3001/api/llm/chatgpt/login/callback',
        body: { ...SECRETS, clientId: 'oaiapp_1', iss: 'https://auth.openai.com' },
      },
    ]);
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe('http://localhost:3100/account/llm?login=connected');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('referrer-policy')).toBe('no-referrer');
    expect(await response.text()).toBe('');
  });

  it('un rechazo también llega al back', async () => {
    answer = async () => Response.json({ outcome: 'cancelled', origin: 'http://localhost:3100' });

    const response = await comeBack({ state: 'un-state', error: 'access_denied', error_description: 'x' });

    expect(sent[0]!.body).toEqual({ state: 'un-state', error: 'access_denied' });
    expect(response.headers.get('location')).toBe('http://localhost:3100/account/llm?login=cancelled');
  });

  it('si no se sabe desde dónde se empezó, sigue en la dirección en la que está', async () => {
    answer = async () => Response.json({ outcome: 'expired', origin: null });

    expect((await comeBack(SECRETS)).headers.get('location')).toBe('/account/llm?login=expired');
  });

  it.each([
    ['contesta con un error', async () => Response.json({ code: 'internal_error' }, { status: 500 })],
    ['no contesta', () => Promise.reject(new TypeError('fetch failed'))],
  ])('si el back %s, la URL queda limpia y nada de lo que llegó va al log', async (_, failing) => {
    const logged = ['error', 'warn', 'log', 'info'].map((name) =>
      vi.spyOn(console, name as 'error').mockImplementation(() => {}),
    );
    answer = failing;

    const response = await comeBack(SECRETS);

    expect(response.headers.get('location')).toBe('/account/llm?login=unavailable');
    const text = logged.flatMap(({ mock }) => mock.calls.flat().map((each) => `${each} ${each?.stack}`)).join();
    for (const value of Object.values(SECRETS)) expect(text).not.toContain(value);
  });

  it('en desarrollo, Next no imprime la URL del pedido', () => {
    const { incomingRequests } = config.logging as { incomingRequests: { ignore: RegExp[] } };

    expect(incomingRequests.ignore.some((each) => each.test(`${PATH}?code=un-code`))).toBe(true);
    expect(incomingRequests.ignore.some((each) => each.test('/account/llm'))).toBe(false);
  });
});
