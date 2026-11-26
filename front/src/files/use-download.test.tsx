import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Problem } from '@/api/problem';
import { Button } from '@/ui/button';
import { InlineError } from '@/ui/inline-error';
import { useDownload } from './use-download';

/** Botón de ejemplo: en la app, la URL es un route handler de `app/` que usa `relayDownload`. */
function ExportButton() {
  const { download, pending, error } = useDownload();

  return (
    <>
      <Button disabled={pending} onClick={() => download('/cvs-base/1/pdf')}>
        Exportar PDF
      </Button>
      <InlineError>{error?.message}</InlineError>
    </>
  );
}

const pdf = () =>
  new Response('%PDF-1.7 cv', {
    headers: {
      'content-type': 'application/pdf',
      'content-disposition': `attachment; filename="Maria - CV.pdf"; filename*=UTF-8''Mar%C3%ADa%20-%20CV.pdf`,
    },
  });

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
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('Descargar un archivo pasando por Next', () => {
  it('baja el archivo con el nombre que manda el servidor', async () => {
    const fetch = vi.fn(async () => pdf());
    vi.stubGlobal('fetch', fetch);
    render(<ExportButton />);

    await userEvent.click(screen.getByRole('button', { name: 'Exportar PDF' }));

    await waitFor(() => expect(saved).toEqual([{ name: 'María - CV.pdf', href: 'blob:apply-lane/1' }]));
    expect(fetch).toHaveBeenCalledWith('/cvs-base/1/pdf', expect.anything());
  });

  it('mientras baja, el botón queda deshabilitado y un doble clic baja una sola vez', async () => {
    let respond: (response: Response) => void = () => {};
    const fetch = vi.fn(() => new Promise<Response>((done) => (respond = done)));
    vi.stubGlobal('fetch', fetch);
    render(<ExportButton />);
    const button = screen.getByRole('button', { name: 'Exportar PDF' });

    await userEvent.dblClick(button);

    expect(button).toBeDisabled();
    respond(pdf());
    await waitFor(() => expect(button).toBeEnabled());
    expect(fetch).toHaveBeenCalledOnce();
    expect(saved).toHaveLength(1);
  });

  it('si falla, el error va inline y no baja nada', async () => {
    const notFound: Problem = { status: 404, code: 'not_found', title: 'No encontrado', detail: 'El CV no existe.' };
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json(notFound, { status: 404, headers: { 'content-type': 'application/problem+json' } }),
      ),
    );
    render(<ExportButton />);

    await userEvent.click(screen.getByRole('button', { name: 'Exportar PDF' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No encontramos lo que buscabas. Puede que se haya borrado: volvé atrás y probá de nuevo.',
    );
    expect(saved).toEqual([]);
  });
});
