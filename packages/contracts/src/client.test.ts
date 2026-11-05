import { describe, expect, it } from 'vitest';
import { createApiClient } from './index.js';

const account = {
  id: '2f1d7a3e-8c4b-4e6a-9f0d-1b2c3d4e5f60',
  createdAt: '2026-11-05T12:00:00.000Z',
};

describe('createApiClient', () => {
  it('lee la cuenta local con GET /account', async () => {
    const requests: Request[] = [];
    const client = createApiClient('http://api.test', {
      fetch: async (request) => {
        requests.push(request as Request);
        return Response.json(account);
      },
    });

    const result = await client.account.getLocal();

    expect(result).toEqual(account);
    expect(requests).toHaveLength(1);
    expect(requests[0]?.method).toBe('GET');
    expect(new URL(requests[0]!.url).pathname).toBe('/account');
  });

  it('falla si la API responde con error', async () => {
    const client = createApiClient('http://api.test', {
      fetch: async () => Response.json({ message: 'boom' }, { status: 500 }),
    });

    await expect(client.account.getLocal()).rejects.toThrow();
  });
});
