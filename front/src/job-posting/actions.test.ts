import { afterEach, describe, expect, it, vi } from 'vitest';
import { deleteJobPosting, updateJobPosting } from './actions';

const { refresh, redirect, DELETE, PATCH } = vi.hoisted(() => ({
  refresh: vi.fn(),
  redirect: vi.fn(),
  DELETE: vi.fn(),
  PATCH: vi.fn(),
}));
vi.mock('next/cache', () => ({ refresh }));
vi.mock('next/navigation', async (original) => ({ ...(await original<object>()), redirect }));
vi.mock('@/api/server', async (original) => ({ ...(await original<object>()), serverApi: () => ({ DELETE, PATCH }) }));

const answer = (status: number, code: string) => ({
  error: { status, code, title: '', detail: '' },
  response: new Response(null, { status }),
});

afterEach(() => vi.clearAllMocks());

describe('Guardar una oferta', () => {
  it('si otra pestaña la borró, lo dice y no refresca: se perdería lo escrito', async () => {
    PATCH.mockResolvedValue(answer(404, 'not_found'));

    expect(await updateJobPosting('a1', { role: 'Backend' })).toMatchObject({
      ok: false,
      error: { message: 'Esta oferta ya no existe: se borró en otra pestaña. Copiá lo que quieras conservar.' },
    });
    expect(refresh).not.toHaveBeenCalled();
  });
});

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
