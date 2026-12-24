import { afterEach, describe, expect, it, vi } from 'vitest';
import { deleteJobPosting } from './actions';

const { refresh, redirect, DELETE } = vi.hoisted(() => ({ refresh: vi.fn(), redirect: vi.fn(), DELETE: vi.fn() }));
vi.mock('next/cache', () => ({ refresh }));
vi.mock('next/navigation', async (original) => ({ ...(await original<object>()), redirect }));
vi.mock('@/api/server', async (original) => ({ ...(await original<object>()), serverApi: () => ({ DELETE }) }));

const answer = (status: number, code: string) => ({
  error: { status, code, title: '', detail: '' },
  response: new Response(null, { status }),
});

afterEach(() => vi.clearAllMocks());

describe('Borrar una oferta', () => {
  it('si otra pestaña ya la borró, es lo que se pidió: vuelve a la lista actualizada', async () => {
    DELETE.mockResolvedValue(answer(404, 'not_found'));

    await deleteJobPosting('a1');

    expect(refresh).toHaveBeenCalledOnce();
    expect(redirect).toHaveBeenCalledWith('/job-postings');
  });

  it('con otro error lo devuelve y no sale de la oferta', async () => {
    DELETE.mockResolvedValue(answer(500, 'internal_error'));

    expect(await deleteJobPosting('a1')).toMatchObject({ ok: false, error: { code: 'internal_error' } });
    expect(redirect).not.toHaveBeenCalled();
  });
});
