// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { POST } from './route';

const sent: Request[] = [];
/** La señal del pedido y no la de `sent`: en Node 24, la de una copia deja de avisar cuando pasa el recolector. */
let signal: AbortSignal;
let answer: (request: Request) => Promise<Response>;
/** Next conserva el pedido mientras lo atiende. En Node 24, si se lo lleva el recolector, su señal deja de avisar. */
let incoming: Request;

beforeEach(() => {
  sent.length = 0;
  vi.stubEnv('API_URL', 'http://backend:3001');
  answer = async () => Response.json({ html: '<main></main>' });
  vi.stubGlobal('fetch', (input: string, init: RequestInit) => {
    const request = new Request(input, init);
    sent.push(request);
    signal = init.signal!;
    return answer(request);
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function post(init: RequestInit = {}, headers: Record<string, string> = {}) {
  incoming = new Request('http://127.0.0.1:3000/cv-preview', {
    method: 'POST',
    headers: {
      host: '127.0.0.1:3000',
      'sec-fetch-site': 'same-origin',
      'content-type': 'application/json',
      ...headers,
    },
    body: JSON.stringify({ language: 'es', content: {} }),
    ...init,
  });
  return POST(incoming);
}

it('devuelve el papel, y un rechazo del back con su estado', async () => {
  expect(await (await post()).json()).toEqual({ html: '<main></main>' });

  answer = async () => Response.json({ status: 413, code: 'payload_too_large' }, { status: 413 });
  expect((await post()).status).toBe(413);
});

it('un pedido de otro sitio o que no es JSON no llega al back', async () => {
  expect((await post({}, { 'sec-fetch-site': 'cross-site' })).status).toBe(403);
  expect((await post({ body: '{' })).status).toBe(400);
  expect(sent).toEqual([]);
});

it('si llega otro cambio, corta el pedido al back y no lo registra como una falla', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  answer = () => new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
  const change = new AbortController();
  const pending = post({ signal: change.signal });
  await vi.waitFor(() => expect(sent).toHaveLength(1));
  change.abort();
  await pending;

  expect(signal.aborted).toBe(true);
  expect(log).not.toHaveBeenCalled();
});
