import { afterEach, expect, it, vi } from 'vitest';
import { saveContent } from './save-content';
import { emptyContent } from './test-content';

const input = { revision: 1, content: emptyContent };

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('devuelve lo que respondió el back, o su error', async () => {
  const saved = { revision: 2, updatedAt: '2026-12-23T12:00:00.000Z', warnings: [] };
  const fetch = vi.fn().mockResolvedValueOnce(Response.json({ ok: true, data: saved }));
  const conflict = { ok: false, error: { code: 'conflict', message: 'Cambió', fields: {} } };
  fetch.mockResolvedValueOnce(Response.json(conflict));
  vi.stubGlobal('fetch', fetch);

  expect(await saveContent('b1', input)).toEqual({ ok: true, data: saved });
  expect(fetch).toHaveBeenCalledWith('/base-cvs/b1/content', expect.objectContaining({ method: 'PUT' }));
  expect(await saveContent('b1', input)).toEqual(conflict);
});

it('si nadie contesta corta el pedido a los 15 segundos: es como no tener conexión', async () => {
  const controller = new AbortController();
  const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(controller.signal);
  vi.stubGlobal(
    'fetch',
    (_url: string, { signal }: RequestInit) =>
      new Promise((_resolve, reject) => {
        signal!.addEventListener('abort', () => reject(signal!.reason as Error));
      }),
  );

  const saving = saveContent('b1', input);
  controller.abort();

  expect(await saving).toMatchObject({
    ok: false,
    error: { code: null, message: expect.stringContaining('No se pudo conectar') },
  });
  expect(timeout).toHaveBeenCalledWith(15_000);
});

it('una página de error en lugar de JSON se reintenta', async () => {
  vi.stubGlobal('fetch', async () => new Response('<h1>502</h1>', { status: 502 }));

  expect(await saveContent('b1', input)).toMatchObject({ ok: false, error: { code: null } });
});
