import { describe, expect, it } from 'vitest';
import { createApiClient, loadLocalAccount } from './client';
import { ApiError } from './problem';

const account = {
  id: '00000000-0000-4000-8000-000000000001',
  createdAt: '2026-11-05T12:00:00.000Z',
};

describe('loadLocalAccount', () => {
  it('lee la cuenta local con GET /api/account', async () => {
    const requests: Request[] = [];
    const client = createApiClient('http://backend.test', async (request) => {
      requests.push(request);
      return Response.json(account);
    });

    expect(await loadLocalAccount(client)).toEqual(account);
    expect(requests.map((r) => `${r.method} ${new URL(r.url).pathname}`)).toEqual(['GET /api/account']);
  });

  it('falla con el error del back si responde con error', async () => {
    const problem = {
      status: 500,
      code: 'internal_error',
      title: 'Error inesperado',
      detail: 'Ocurrió un error inesperado.',
    };
    const client = createApiClient('http://backend.test', async () =>
      Response.json(problem, { status: 500, headers: { 'content-type': 'application/problem+json' } }),
    );

    const failure = await loadLocalAccount(client).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(ApiError);
    expect(failure).toMatchObject({ status: 500, body: problem });
  });

  it('falla si el back no responde', async () => {
    const client = createApiClient('http://backend.test', async () => {
      throw new TypeError('fetch failed');
    });

    await expect(loadLocalAccount(client)).rejects.toThrow('fetch failed');
  });
});
