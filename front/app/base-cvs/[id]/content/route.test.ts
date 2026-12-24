// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PUT } from './route';

const SAVED = { revision: 2, updatedAt: '2026-12-24T12:00:00.000Z', warnings: [] };
const sent: Request[] = [];
/** La señal del pedido y no la de `sent`: en Node 24, la de una copia deja de avisar cuando pasa el recolector. */
let signal: AbortSignal;
let answer: (request: Request) => Promise<Response>;

beforeEach(() => {
  sent.length = 0;
  vi.stubEnv('API_URL', 'http://backend:3001');
  answer = async () => Response.json(SAVED);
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

function put(init: RequestInit = {}, headers: Record<string, string> = {}) {
  const request = new Request('http://127.0.0.1:3000/base-cvs/b1/content', {
    method: 'PUT',
    headers: {
      host: '127.0.0.1:3000',
      'sec-fetch-site': 'same-origin',
      'content-type': 'application/json',
      ...headers,
    },
    body: JSON.stringify({ revision: 1, content: {} }),
    ...init,
  });
  return PUT(request, { params: Promise.resolve({ id: 'b1' }) });
}

/** Un back que no contesta: solo termina si le cortan el pedido. */
const hang = () => new Promise<Response>((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)));

it('guarda en el CV de la ruta y devuelve lo que respondió el back, o su error', async () => {
  expect(await (await put()).json()).toEqual({ ok: true, data: SAVED });
  expect(sent[0]).toMatchObject({ method: 'PUT', url: 'http://backend:3001/api/base-cvs/b1/content' });
  expect(await sent[0]!.json()).toEqual({ revision: 1, content: {} });

  answer = async () => Response.json({ status: 409, code: 'conflict', title: '', detail: '' }, { status: 409 });
  expect(await (await put()).json()).toMatchObject({ ok: false, error: { code: 'conflict' } });
});

it('un pedido de otro sitio o que no es JSON no llega al back', async () => {
  expect((await put({}, { 'sec-fetch-site': 'cross-site' })).status).toBe(403);
  expect((await put({ body: '{' })).status).toBe(400);
  expect(sent).toEqual([]);
});

it('si el back no contesta en 10 segundos, corta y lo dice', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const expired = new AbortController();
  const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(expired.signal);
  answer = hang;
  const pending = put();
  await vi.waitFor(() => expect(sent).toHaveLength(1));
  expired.abort();

  expect(await (await pending).json()).toMatchObject({ ok: false, error: { code: null } });
  expect(timeout).toHaveBeenCalledWith(10_000);
});

it('cerrar la pestaña no corta un guardado que ya salió', async () => {
  let respond: (response: Response) => void;
  answer = () => new Promise((resolve) => (respond = resolve));
  const closing = new AbortController();
  const pending = put({ signal: closing.signal });
  await vi.waitFor(() => expect(sent).toHaveLength(1));
  closing.abort();

  expect(signal.aborted).toBe(false);
  respond!(Response.json(SAVED));
  expect(await (await pending).json()).toEqual({ ok: true, data: SAVED });
});
