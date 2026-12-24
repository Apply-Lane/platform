import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Problem } from '@/api/problem';
import { downloadFile } from './download-file';

const URL_OF_PDF = '/cv-exports/1/pdf';
let saved: { name: string; href: string }[];

beforeEach(() => {
  saved = [];
  // jsdom no baja archivos: se registra qué link se cliqueó.
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    saved.push({ name: this.download, href: this.href });
  });
  URL.createObjectURL = vi.fn(() => 'blob:apply-lane/1');
  URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('baja el archivo con el nombre que manda el servidor, con sus tildes', async () => {
  const disposition = `attachment; filename="Maria - CV.pdf"; filename*=UTF-8''Mar%C3%ADa%20-%20CV.pdf`;
  vi.stubGlobal('fetch', async () => new Response('%PDF', { headers: { 'content-disposition': disposition } }));

  expect(await downloadFile(URL_OF_PDF)).toBeUndefined();

  expect(saved).toEqual([{ name: 'María - CV.pdf', href: 'blob:apply-lane/1' }]);
});

it('si falla, devuelve por qué y no baja nada', async () => {
  const problem: Problem = { status: 404, code: 'not_found', title: 'No encontrado', detail: 'No existe.' };
  vi.stubGlobal('fetch', async () => Response.json(problem, { status: 404 }));

  expect(await downloadFile(URL_OF_PDF)).toMatchObject({ code: 'not_found' });
  expect(saved).toEqual([]);
});

it('si el servidor deja de responder, también a mitad del archivo, corta y lo dice', async () => {
  const expired = new AbortController();
  const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(expired.signal);
  vi.stubGlobal('fetch', async (_url: string, { signal }: RequestInit) => {
    const body = new ReadableStream({
      start: (controller) => signal?.addEventListener('abort', () => controller.error(signal.reason)),
    });
    return new Response(body);
  });

  const result = downloadFile(URL_OF_PDF);
  expired.abort(new DOMException('', 'TimeoutError'));

  expect((await result)?.message).toContain('No se pudo conectar con Apply Lane.');
  expect(timeout).toHaveBeenCalledWith(30_000);
  expect(saved).toEqual([]);
});
