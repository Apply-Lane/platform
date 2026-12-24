// @vitest-environment node
// El servidor de Next corre en Node: `File`, `FormData` y `Response` son los de Node, no los de jsdom.

import { afterEach, describe, expect, it, vi } from 'vitest';
import createClient from 'openapi-fetch';
import { createApiClient } from './client';
import { ApiError, type Problem } from './problem';
import { cancelledBy, read, relayDownload, toResult } from './server';

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NOT_FOUND');
  },
}));

afterEach(() => {
  vi.restoreAllMocks();
});

const account = { id: '00000000-0000-4000-8000-000000000001', createdAt: '2026-11-05T12:00:00.000Z' };

const notFound: Problem = { status: 404, code: 'not_found', title: 'No encontrado', detail: 'La cuenta no existe.' };
const internalError: Problem = {
  status: 500,
  code: 'internal_error',
  title: 'Error inesperado',
  detail: 'Ocurrió un error inesperado.',
};

function backThatResponds(response: () => Response) {
  return createApiClient('http://backend.test', async () => response());
}

function problemResponse(problem: Problem) {
  return Response.json(problem, { status: problem.status, headers: { 'content-type': 'application/problem+json' } });
}

describe('read, para leer en un componente de servidor', () => {
  it('devuelve lo que respondió el back', async () => {
    const api = backThatResponds(() => Response.json(account));

    expect(await read(api.GET('/api/account'))).toEqual(account);
  });

  it('si el back responde 404, muestra «no encontrado»', async () => {
    const api = backThatResponds(() => problemResponse(notFound));

    await expect(read(api.GET('/api/account'))).rejects.toThrow('NOT_FOUND');
  });

  it('con otro error del back, falla con ese error y la pantalla muestra la página de error', async () => {
    const api = backThatResponds(() => problemResponse(internalError));

    const failure = await read(api.GET('/api/account')).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(ApiError);
    expect(failure).toMatchObject({ status: 500, body: internalError });
  });
});

describe('toResult, para cambiar datos desde una acción', () => {
  it('si salió bien, devuelve los datos del back', async () => {
    const api = backThatResponds(() => Response.json(account));

    expect(await toResult(api.GET('/api/account'))).toEqual({ ok: true, data: account });
  });

  it('una respuesta sin cuerpo también salió bien', async () => {
    const api = backThatResponds(() => new Response(null, { status: 204 }));

    expect(await toResult(api.GET('/api/account'))).toEqual({ ok: true, data: undefined });
  });

  it('si el back rechaza los datos, devuelve el texto general, uno por campo y el code', async () => {
    const api = backThatResponds(() =>
      problemResponse({
        status: 400,
        code: 'validation_failed',
        title: 'Datos inválidos',
        detail: 'Hay campos con problemas: «name».',
        errors: [{ field: 'name', code: 'required', detail: 'Falta este campo.' }],
      }),
    );

    expect(await toResult(api.GET('/api/account'))).toEqual({
      ok: false,
      error: {
        message: 'Hay datos para revisar. Corregí los campos marcados y volvé a intentar.',
        fields: { name: 'Completá este campo.' },
        code: 'validation_failed',
      },
    });
  });

  it('si el back no responde, no tira: devuelve el error de conexión y lo deja en el log', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const api = createApiClient('http://backend.test', async () => {
      throw new TypeError('fetch failed');
    });

    expect(await toResult(api.GET('/api/account'))).toEqual({
      ok: false,
      error: {
        message: 'No se pudo conectar con Apply Lane. Revisá que la app esté levantada y volvé a intentar.',
        fields: {},
        code: null,
      },
    });
    expect(log).toHaveBeenCalled();
  });
});

describe('cancelledBy, para que un pedido al back se corte', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each(['GET', 'DELETE'] as const)('sirve para un %s, que no tiene cuerpo', async (method) => {
    const sent: Request[] = [];
    // `Request` valida lo mismo que `fetch`: un `GET` con cuerpo tira.
    vi.stubGlobal('fetch', async (url: string, options: RequestInit) => {
      sent.push(new Request(url, options));
      return Response.json(account);
    });
    const leave = new AbortController();

    const response = await cancelledBy(leave.signal).fetch(new Request('http://backend.test/api/account', { method }));

    expect(await response.json()).toEqual(account);
    expect(sent[0]).toMatchObject({ url: 'http://backend.test/api/account', method, body: null });
    leave.abort();
    expect(sent[0]!.signal.aborted).toBe(true);
  });

  it('manda el cuerpo de un POST', async () => {
    const bodies: unknown[] = [];
    vi.stubGlobal('fetch', async (_: string, { body }: RequestInit) => {
      bodies.push(body);
      return Response.json(account);
    });

    await cancelledBy(new AbortController().signal).fetch(
      new Request('http://backend.test/api/account', { method: 'POST', body: '{"name":"Nubix"}' }),
    );

    expect(bodies).toEqual(['{"name":"Nubix"}']);
  });
});

/** Endpoints falsos: el back todavía no tiene ninguno de archivos. */
interface FilePaths {
  '/api/files': {
    post: {
      requestBody: { content: { 'multipart/form-data': FormData } };
      responses: { 201: { content: { 'application/json': { id: string } } } };
    };
    get: {
      responses: {
        200: { content: { 'application/pdf': string } };
        404: { content: { 'application/problem+json': Problem } };
      };
    };
  };
}

function fileBack(respond: (request: Request) => Promise<Response>) {
  return createClient<FilePaths>({ baseUrl: 'http://backend.test', fetch: respond });
}

describe('Subir un archivo pasando por Next', () => {
  it('llega al back como multipart, con el archivo tal cual', async () => {
    const received: { contentType: string | null; file: FormDataEntryValue | null }[] = [];
    const api = fileBack(async (request) => {
      received.push({ contentType: request.headers.get('content-type'), file: (await request.formData()).get('file') });
      return Response.json({ id: 'f1' }, { status: 201 });
    });
    const form = new FormData();
    form.append('file', new File(['%PDF-1.7 cv'], 'cv.pdf', { type: 'application/pdf' }));

    expect(await toResult(api.POST('/api/files', { body: form }))).toEqual({ ok: true, data: { id: 'f1' } });
    expect(received[0]?.contentType).toMatch(/^multipart\/form-data; boundary=/);
    expect(received[0]?.file).toBeInstanceOf(File);
    expect(await (received[0]?.file as File).text()).toBe('%PDF-1.7 cv');
  });
});

describe('relayDownload, para bajar un archivo desde un route handler', () => {
  it('pasa al navegador el archivo del back, con su tipo y su nombre, sin caché', async () => {
    const api = fileBack(
      async () =>
        new Response('%PDF-1.7 cv', {
          headers: {
            'content-type': 'application/pdf',
            'content-disposition': 'attachment; filename="cv.pdf"',
            'x-request-id': 'interno',
          },
        }),
    );

    const response = await relayDownload(api.GET('/api/files', { parseAs: 'stream' }));

    expect(response.status).toBe(200);
    expect(await response.text()).toBe('%PDF-1.7 cv');
    expect(Object.fromEntries(response.headers)).toEqual({
      'content-type': 'application/pdf',
      'content-disposition': 'attachment; filename="cv.pdf"',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    });
  });

  it('si el back responde con error, lo pasa con su estado y su cuerpo', async () => {
    const api = fileBack(async () => problemResponse(notFound));

    const response = await relayDownload(api.GET('/api/files', { parseAs: 'stream' }));

    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toBe('application/problem+json');
    expect(await response.json()).toEqual(notFound);
  });

  it('si el back no responde, contesta 503 con un error de la API', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const api = fileBack(async () => {
      throw new TypeError('fetch failed');
    });

    const response = await relayDownload(api.GET('/api/files', { parseAs: 'stream' }));

    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ status: 503, code: 'service_unavailable' });
  });
});
