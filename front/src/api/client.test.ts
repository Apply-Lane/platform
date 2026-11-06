import { describe, expect, it } from 'vitest';
import { createApiClient, loadLocalAccount } from './client';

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

    expect(await loadLocalAccount(client)).toEqual({ ok: true, account });
    expect(requests.map((r) => `${r.method} ${new URL(r.url).pathname}`)).toEqual(['GET /api/account']);
  });

  it('avisa que no pudo leerla si el back responde con error', async () => {
    const client = createApiClient('http://backend.test', async () =>
      Response.json({ message: 'boom' }, { status: 500 }),
    );

    expect(await loadLocalAccount(client)).toEqual({ ok: false });
  });

  it('avisa que no pudo leerla si el back no responde', async () => {
    const client = createApiClient('http://backend.test', async () => {
      throw new TypeError('fetch failed');
    });

    expect(await loadLocalAccount(client)).toEqual({ ok: false });
  });
});
