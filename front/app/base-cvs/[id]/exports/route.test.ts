// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { POST } from './route';

const EXPORTED = { id: 'e1', revision: 3, createdAt: '2026-12-24T12:00:00.000Z' };
const sent: Request[] = [];
let answer: () => Response;

beforeEach(() => {
  sent.length = 0;
  vi.stubEnv('API_URL', 'http://backend:3001');
  answer = () => Response.json(EXPORTED, { status: 201 });
  vi.stubGlobal('fetch', async (input: string, init: RequestInit) => {
    sent.push(new Request(input, init));
    return answer();
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function post(body: string, headers: Record<string, string> = {}) {
  const request = new Request('http://127.0.0.1:3000/base-cvs/b1/exports', {
    method: 'POST',
    headers: {
      host: '127.0.0.1:3000',
      'sec-fetch-site': 'same-origin',
      'content-type': 'application/json',
      ...headers,
    },
    body,
  });
  return POST(request, { params: Promise.resolve({ id: 'b1' }) });
}

it('exporta el CV de la ruta y devuelve la exportación, o el error del back', async () => {
  expect(await (await post('{"revision":3}')).json()).toEqual({ ok: true, data: EXPORTED });
  expect(sent[0]).toMatchObject({ method: 'POST', url: 'http://backend:3001/api/base-cvs/b1/exports' });
  expect(await sent[0]!.json()).toEqual({ revision: 3 });

  answer = () => Response.json({ status: 503, code: 'pdf_busy', title: '', detail: '' }, { status: 503 });
  expect(await (await post('{"revision":3}')).json()).toMatchObject({ ok: false, error: { code: 'pdf_busy' } });
});

it('un pedido de otro sitio o que no es JSON no llega al back', async () => {
  expect((await post('{"revision":3}', { 'sec-fetch-site': 'cross-site' })).status).toBe(403);
  expect((await post('{')).status).toBe(400);
  expect(sent).toEqual([]);
});
