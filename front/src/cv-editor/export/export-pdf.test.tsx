import type { ReactNode } from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, type ProblemCode } from '@/api/problem';
import { failure } from '@/api/result';
import { CvEditor } from '../cv-editor';
import { CvSessionsProvider } from '../cv-sessions';
import type { SaveContent } from '../save-content';
import { baseCv, fullContent } from '../test-content';

const router = { refresh() {} };
vi.mock('next/navigation', async (original) => ({ ...(await original<object>()), useRouter: () => router }));

const problem = (code: ProblemCode) => failure(new ApiError(409, { status: 409, code, title: '', detail: '' }));

const exported = (revision: number) =>
  Response.json({ ok: true, data: { id: `export-${revision}`, revision, createdAt: '2026-12-24T12:00:00.000Z' } });

const pdf = () =>
  new Response('%PDF-1.7', { headers: { 'content-disposition': `attachment; filename="Ana Ejemplo - Backend.pdf"` } });

let nextId = 0;
/** Las revisiones que se pidió exportar. */
let requested: number[];
let downloaded: string[];
let savedFiles: string[];
let answerExport: (revision: number) => Response | Promise<Response>;

beforeEach(() => {
  requested = [];
  downloaded = [];
  savedFiles = [];
  answerExport = exported;
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal('fetch', async (url: string, init?: { body: string }) => {
    if (url === '/cv-preview') return Response.json({ html: '<main></main>' });
    if (url.startsWith('/base-cvs/') && url.endsWith('/exports')) {
      const { revision } = JSON.parse(init!.body);
      requested.push(revision);
      return answerExport(revision);
    }
    downloaded.push(url);
    return pdf();
  });
  // jsdom no baja archivos: se registra qué link se cliqueó.
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    savedFiles.push(this.download);
  });
  URL.createObjectURL = vi.fn(() => 'blob:apply-lane/1');
  URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const saves: SaveContent = async (_id, { revision }) => ({
  ok: true,
  data: { revision: revision + 1, updatedAt: '2026-12-24T12:00:00.000Z', warnings: [] },
});

function open(save: SaveContent = saves) {
  const cv = { ...baseCv, id: `cv-${nextId++}`, content: fullContent, revision: 4 };
  const { rerender } = render(<CvEditor cv={cv} />, {
    wrapper: ({ children }: { children: ReactNode }) => <CvSessionsProvider save={save}>{children}</CvSessionsProvider>,
  });
  return { leave: () => rerender(<h1>Ofertas</h1>), comeBack: () => rerender(<CvEditor cv={cv} />) };
}

const button = () => screen.getByRole('button', { name: /^Export/ });
const edit = () => userEvent.type(screen.getByRole('textbox', { name: 'Resumen' }), ' Más.');

describe('Exportar PDF', () => {
  it('exporta la revisión que se ve y baja el archivo con su nombre', async () => {
    open();

    await userEvent.click(screen.getByRole('button', { name: 'Exportar PDF' }));

    await waitFor(() => expect(savedFiles).toEqual(['Ana Ejemplo - Backend.pdf']));
    expect(requested).toEqual([4]);
    expect(downloaded).toEqual(['/cv-exports/export-4/pdf']);
  });

  it('mientras exporta el botón queda deshabilitado con el foco, y un doble clic exporta y baja una sola vez', async () => {
    let respond: () => void = () => {};
    answerExport = (revision) => new Promise((resolve) => (respond = () => resolve(exported(revision))));
    open();

    await userEvent.dblClick(button());

    expect(button()).toHaveTextContent('Exportando PDF');
    expect(button()).toHaveAttribute('aria-disabled', 'true');
    expect(button()).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    respond();
    await waitFor(() => expect(button()).not.toHaveAttribute('aria-disabled'));
    expect(button()).toHaveTextContent('Exportar PDF');
    expect(requested).toHaveLength(1);
    expect(savedFiles).toHaveLength(1);
  });

  it('con cambios sin guardar, primero los guarda y exporta esa revisión', async () => {
    const save = vi.fn(saves);
    open(save);
    await edit();

    await userEvent.click(button());

    await waitFor(() => expect(savedFiles).toHaveLength(1));
    expect(save).toHaveBeenCalledOnce();
    expect(save.mock.calls[0]![1].content.summary!.text).toMatch(/ Más\.$/);
    expect(requested).toEqual([5]);
  });

  it('si no puede guardar no exporta la versión anterior, lo dice, y el aviso se va cuando se guarda', async () => {
    let online = false;
    open((id, input) => (online ? saves(id, input) : Promise.resolve(failure(new TypeError('fetch failed')))));
    await edit();

    await userEvent.click(button());

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se exportó: hay cambios sin guardar. Cuando se guarden, volvé a exportar.',
    );
    expect(requested).toEqual([]);
    online = true;
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    await userEvent.click(button());
    await waitFor(() => expect(requested).toEqual([5]));
  });

  it('si el back rechaza lo escrito, no lo manda de nuevo ni exporta', async () => {
    const save = vi.fn<SaveContent>(async () => problem('validation_failed'));
    open(save);
    await edit();
    await userEvent.click(button());
    await screen.findByRole('alert');

    await userEvent.click(button());

    expect(await screen.findByRole('alert')).toHaveTextContent('hay cambios sin guardar');
    expect(save).toHaveBeenCalledOnce();
    expect(requested).toEqual([]);
  });

  it('si el CV cambió en otra pestaña y no hay nada sin guardar, alcanza con recargar la página', async () => {
    answerExport = () => Response.json(problem('conflict'));
    open();

    await userEvent.click(button());

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se exportó: este CV cambió en otra pestaña. Recargá la página y volvé a exportar.',
    );
    expect(requested).toEqual([4]);
  });

  it.each([
    ['sin nada por guardar', false],
    ['con cambios sin guardar', true],
  ])('si el CV se borró, el estado lo dice, una sola vez, y ya no se puede exportar (%s)', async (_, edited) => {
    answerExport = () => Response.json(problem('not_found'));
    open(async () => problem('not_found'));
    if (edited) await edit();

    await userEvent.click(button());

    expect(await screen.findByText(/^Sin guardar\. Este CV se borró/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ir a CVs base' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(button()).toHaveTextContent('Exportar PDF');
    expect(button()).toHaveAttribute('aria-disabled', 'true');
    expect(button()).toHaveClass('aria-disabled:text-text-disabled');
    await userEvent.click(button());
    expect(requested).toEqual(edited ? [] : [4]);
  });

  it('con algo sin guardar, recargar la página no alcanza: el estado ofrece «Recargar CV» y no se repite por qué', async () => {
    const message = 'No se exportó. Después de recargar el CV, volvé a exportar.';
    answerExport = () => Response.json(problem('conflict'));
    open(async () => problem('conflict'));
    await userEvent.click(button());
    expect(await screen.findByRole('alert')).toHaveTextContent('Recargá la página');

    // Escribir después del aviso cambia lo que hay que hacer.
    await edit();
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(message), { timeout: 3000 });
    expect(screen.getByRole('button', { name: 'Recargar CV' })).toBeInTheDocument();
    expect(screen.getAllByText(/cambió en otra pestaña/)).toHaveLength(1);

    await userEvent.click(button());
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(requested).toEqual([4]);
  });

  it('si se siguió escribiendo mientras exportaba, exporta la revisión nueva', async () => {
    // El guardado de lo último entra antes que la exportación: para el back, la 4 ya es vieja.
    answerExport = async (revision) => {
      if (revision > 4) return exported(revision);
      await edit();
      return Response.json(problem('conflict'));
    };
    open();

    await userEvent.click(button());

    await waitFor(() => expect(savedFiles).toHaveLength(1), { timeout: 3000 });
    expect(requested).toEqual([4, 5]);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it.each<[ProblemCode, string]>([
    ['pdf_unavailable', 'el servicio que lo arma no responde. Revisá que la app esté levantada completa'],
    ['pdf_busy', 'Hay demasiados PDF en espera. Probá de nuevo en unos segundos.'],
    ['pdf_timeout', 'El PDF tardó demasiado en generarse. Volvé a intentar'],
    ['pdf_too_large', 'El contenido es demasiado grande para exportarlo. Acortalo'],
    ['pdf_failed', 'No pudimos generar el PDF. Volvé a intentar'],
  ])('con %s dice qué pasó y qué hacer, y se puede seguir editando y volver a exportar', async (code, message) => {
    answerExport = () => Response.json(problem(code));
    open();
    await userEvent.click(button());
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(savedFiles).toEqual([]);

    answerExport = exported;
    await edit();
    await userEvent.click(button());

    await waitFor(() => expect(savedFiles).toHaveLength(1));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(requested).toEqual([4, 5]);
  });

  it('anuncia que está exportando y que terminó', async () => {
    let respond: () => void = () => {};
    answerExport = (revision) => new Promise((resolve) => (respond = () => resolve(exported(revision))));
    open();
    const regions = screen.getAllByRole('status');

    await userEvent.click(button());

    const announcement = regions.find((region) => region.textContent === 'Exportando PDF');
    expect(announcement).toBeDefined();
    respond();
    await waitFor(() => expect(announcement).toHaveTextContent('PDF exportado'));
  });

  it('dice a la vista que se exportó, hasta que se cambia algo', async () => {
    open();

    await userEvent.click(button());

    const done = await screen.findByText('PDF exportado');
    expect(done).not.toHaveClass('sr-only');
    expect(done.closest('.sr-only')).toBeNull();
    await edit();
    expect(screen.queryByText('PDF exportado')).not.toBeInTheDocument();
  });

  it('con una fecha a medio escribir exporta igual, y dice que salió sin ella', async () => {
    open();
    await userEvent.type(screen.getAllByRole('textbox', { name: 'Año de inicio' })[0]!, '{Backspace}');

    await userEvent.click(button());

    expect(await screen.findByText('PDF exportado sin la fecha que falta completar')).toBeInTheDocument();
    expect(requested).toEqual([4]);
  });

  it('salir del editor y volver retoma la exportación en curso: no sale otra, y si falla se avisa', async () => {
    let respond: (response: Response) => void = () => {};
    answerExport = () => new Promise((resolve) => (respond = resolve));
    const { leave, comeBack } = open();
    await userEvent.click(button());
    await waitFor(() => expect(requested).toEqual([4]));

    leave();
    comeBack();
    expect(button()).toHaveTextContent('Exportando PDF');
    await userEvent.click(button());
    leave();
    respond(Response.json(problem('pdf_failed')));
    await vi.waitFor(() => expect(requested).toEqual([4]));
    comeBack();

    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos generar el PDF.');
    expect(button()).toHaveTextContent('Exportar PDF');
    expect(savedFiles).toEqual([]);
  });

  it('si la exportación termina con el editor cerrado, el archivo baja igual, una vez', async () => {
    let respond: (response: Response) => void = () => {};
    answerExport = () => new Promise((resolve) => (respond = resolve));
    const { leave, comeBack } = open();
    await userEvent.click(button());
    await waitFor(() => expect(requested).toEqual([4]));

    leave();
    respond(exported(4));
    await waitFor(() => expect(savedFiles).toHaveLength(1));
    comeBack();

    expect(button()).toHaveTextContent('Exportar PDF');
    expect(savedFiles).toHaveLength(1);
  });
});
