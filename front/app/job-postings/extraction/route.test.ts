// @vitest-environment node
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from './route';

const EXTRACTION = {
  company: 'Nubix Pagos',
  role: null,
  location: null,
  publishedOn: null,
  publishedOnEstimatedFrom: null,
};
const sent: Request[] = [];
/** La señal del pedido y no la de `sent`: en Node 24, la de una copia deja de avisar cuando pasa el recolector. */
let signal: AbortSignal;
let answer: (request: Request) => Promise<Response>;

beforeEach(() => {
  vi.stubEnv('API_URL', 'http://backend:3001');
  answer = async () => Response.json(EXTRACTION);
  vi.stubGlobal('fetch', (input: Request | string, init?: RequestInit) => {
    const request = new Request(input, init);
    sent.push(request);
    signal = init!.signal!;
    return answer(request);
  });
});

afterEach(() => {
  sent.length = 0;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

/** Next conserva el pedido mientras lo atiende. En Node 24, si se lo lleva el recolector, su señal deja de avisar. */
let kept: Request;

function incoming(headers: Record<string, string> = {}, init: RequestInit = {}) {
  kept = new Request('http://127.0.0.1:3000/job-postings/extraction', {
    method: 'POST',
    headers: {
      host: '127.0.0.1:3000',
      origin: 'http://127.0.0.1:3000',
      'sec-fetch-site': 'same-origin',
      'content-type': 'application/json',
      ...headers,
    },
    body: JSON.stringify({ text: 'Nubix Pagos', today: '2026-12-23', accountId: 'otra' }),
    ...init,
  });
  return kept;
}

const post = (...args: Parameters<typeof incoming>) => POST(incoming(...args));

describe('Ruta que completa los datos de una oferta', () => {
  it('le pasa al back solo el texto y el día, sin los encabezados del navegador', async () => {
    const response = await post();

    expect(await response.json()).toEqual({ ok: true, data: EXTRACTION });
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await sent[0]!.json()).toEqual({ text: 'Nubix Pagos', today: '2026-12-23' });
    for (const name of ['host', 'origin', 'sec-fetch-site']) expect(sent[0]!.headers.has(name)).toBe(false);
  });

  it('un error del back vuelve con el texto para mostrar', async () => {
    answer = async () =>
      Response.json({ status: 503, code: 'llm_unavailable', title: '', detail: '' }, { status: 503 });

    expect(await (await post()).json()).toMatchObject({
      ok: false,
      error: { code: 'llm_unavailable', message: expect.stringContaining('caído o sobrecargado') },
    });
  });

  it.each([
    ['otro sitio', { 'sec-fetch-site': 'cross-site' }],
    ['otro puerto de la máquina', { 'sec-fetch-site': 'same-site' }],
    ['otro origen, en un navegador sin Sec-Fetch-Site', { 'sec-fetch-site': '', origin: 'http://127.0.0.1:8080' }],
    ['un nombre que apunta a esta máquina', { host: 'ajeno.example:3000', origin: 'http://ajeno.example:3000' }],
  ])('un pedido desde %s se rechaza y no gasta la key', async (_, headers) => {
    const response = await post(headers);

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ ok: false, error: { code: 'cross_site_request' } });
    expect(sent).toEqual([]);
  });

  it('un cuerpo que no es JSON se rechaza', async () => {
    expect((await post({ 'content-type': 'text/plain' })).status).toBe(415);
    for (const body of ['{', 'null']) expect((await post({}, { body })).status).toBe(400);
    expect(sent).toEqual([]);
  });

  it('si el navegador corta, corta el pedido al back y no lo registra como una falla', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    answer = () => new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
    const leave = new AbortController();
    const pending = post({}, { signal: leave.signal });
    await vi.waitFor(() => expect(sent).toHaveLength(1));

    // Como corta Next cuando el navegador se va.
    leave.abort(Object.assign(new Error(), { name: 'ResponseAborted' }));
    await pending;

    expect(signal.aborted).toBe(true);
    expect(log).not.toHaveBeenCalled();
  });

  it('el corte llega al back aunque en el medio pase el recolector de memoria', async () => {
    vi.unstubAllGlobals();
    // Como el `fetch` de Next: un `Request` lo copia. En Node 24, la copia pierde la cancelación.
    const { fetch } = globalThis;
    vi.stubGlobal('fetch', (input: Request | string, init?: RequestInit) =>
      typeof input === 'string' ? fetch(input, init) : fetch(new Request(new Request(input, init))),
    );
    setFlagsFromString('--expose-gc');
    const collectGarbage = runInNewContext('gc') as () => void;
    const arrived = vi.fn();
    const closed = vi.fn();
    const back = createServer((request, response) => {
      request.resume();
      response.once('close', closed);
      arrived();
    });
    await new Promise<void>((resolve) => back.listen(0, '127.0.0.1', resolve));
    vi.stubEnv('API_URL', `http://127.0.0.1:${(back.address() as AddressInfo).port}`);
    vi.resetModules();
    const route = await import('./route');
    const leave = new AbortController();
    void route.POST(incoming({}, { signal: leave.signal }));
    await vi.waitFor(() => expect(arrived).toHaveBeenCalled());
    collectGarbage();
    await new Promise((resolve) => setTimeout(resolve, 20));
    collectGarbage();

    leave.abort();

    await vi.waitFor(() => expect(closed).toHaveBeenCalled());
    back.close();
  });
});
