import { act, cleanup, fireEvent, render as renderBare, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Link from 'next/link';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BaseCv, CvContent, Language } from '@/api/client';
import { ApiError, type ProblemCode } from '@/api/problem';
import { failure } from '@/api/result';
import type { SaveContent } from './autosave';
import { CvEditor } from './cv-editor';
import { CvSessionsProvider } from './cv-sessions';
import { baseCv, emptyContent, fullContent } from './test-content';

let nextId = 0;
const router = { push: vi.fn(), prefetch: vi.fn() };
vi.mock('next/navigation', async (original) => ({ ...(await original<object>()), useRouter: () => router }));

/** El proveedor vive en el layout de la app. */
const render = (ui: ReactElement) => renderBare(ui, { wrapper: CvSessionsProvider });

let previews: { language: Language; content: CvContent }[];

beforeEach(() => {
  previews = [];
  router.push.mockReset();
  // jsdom no implementa los diálogos modales ni mide elementos.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, { body }: { body: string }) => {
      previews.push(JSON.parse(body));
      return Response.json({ html: '<main></main>' });
    }),
  );
});
afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

/** Un CV distinto por test: la sesión de uno sigue guardando cuando ya empezó el siguiente. */
const cvWith = (content: CvContent, change: Partial<BaseCv> = {}): BaseCv => ({
  ...baseCv,
  id: `cv-${nextId++}`,
  content,
  ...change,
});

function recordingSave() {
  const sent: { revision: number; content: CvContent }[] = [];
  const save: SaveContent = async (input) => {
    sent.push(structuredClone(input));
    return { ok: true, data: { revision: input.revision + 1, updatedAt: '2026-12-23T12:00:00.000Z', warnings: [] } };
  };
  return { sent, save };
}

const rejecting =
  (code: ProblemCode): SaveContent =>
  async () =>
    failure(new ApiError(409, { status: 409, code, title: '', detail: '' }));
const unreachable: SaveContent = async () => failure(new TypeError('fetch failed'));
const indicator = () => screen.getByText(/^(Guardado|Guardando|Sin guardar\. .*)$/);
const summaryField = () => screen.getByRole('textbox', { name: 'Resumen' });
const saved = () => waitFor(() => expect(indicator()).toHaveTextContent(/^Guardado$/), { timeout: 3000 });

describe('Editor de CV', () => {
  it('guarda contacto y resumen, y la vista previa recibe cada cambio sin esperar al guardado', async () => {
    const { sent, save } = recordingSave();
    render(<CvEditor cv={cvWith(emptyContent)} save={save} />);

    await userEvent.type(screen.getByLabelText('Nombre completo'), 'Ana Ejemplo');
    await userEvent.type(screen.getByLabelText('Email'), 'ana@example.com');
    await userEvent.type(summaryField(), 'Backend.');
    expect(indicator()).toHaveTextContent('Guardando');
    expect(previews.at(-1)).toMatchObject({ language: 'es', content: { summary: { text: 'Backend.' } } });
    expect(sent).toHaveLength(0);

    await saved();
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      revision: 1,
      content: { contact: { fullName: 'Ana Ejemplo', email: 'ana@example.com' }, summary: { text: 'Backend.' } },
    });
    expect(sent[0]!.content.summary!.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('editar contacto y resumen no toca lo que el CV tiene en las secciones que no se editan', async () => {
    const { sent, save } = recordingSave();
    render(<CvEditor cv={cvWith(fullContent)} save={save} />);

    await userEvent.type(screen.getByLabelText('Título'), ' senior');
    await userEvent.type(summaryField(), ' Fin.');
    await saved();

    expect(sent.at(-1)!.content).toEqual({
      ...fullContent,
      contact: { ...fullContent.contact, headline: `${fullContent.contact.headline} senior` },
      summary: { ...fullContent.summary, text: `${fullContent.summary!.text} Fin.` },
    });
    expect(screen.queryByText('Fintech Ejemplo S.A.')).not.toBeInTheDocument();
  });

  it('agrega, edita y quita links; cada uno conserva su id', async () => {
    const { sent, save } = recordingSave();
    render(<CvEditor cv={cvWith(fullContent)} save={save} />);
    const [linkedIn, gitHub] = fullContent.contact.links;

    await userEvent.click(screen.getByRole('button', { name: 'Agregar link' }));
    expect(screen.getByLabelText('Link 3')).toHaveFocus();
    await userEvent.keyboard('ana.example.com');
    await userEvent.click(screen.getByRole('button', { name: 'Quitar link 1' }));
    expect(screen.getByRole('button', { name: 'Agregar link' })).toHaveFocus();
    await userEvent.type(screen.getByLabelText('Link 1'), '/cv');
    await saved();

    expect(sent.at(-1)!.content.contact.links).toEqual([
      { ...gitHub, url: `${gitHub!.url}/cv` },
      { id: expect.not.stringMatching(linkedIn!.id), label: '', url: 'ana.example.com' },
    ]);
  });

  it('al abrir marca los avisos que trae el CV, y se van al corregir el campo', async () => {
    const content = { ...emptyContent, contact: { fullName: 'Ana', email: 'ana@', links: [] } };
    const warnings = [{ field: 'content.contact.email', code: 'invalid' as const, detail: '' }];
    const { sent, save } = recordingSave();
    render(<CvEditor cv={cvWith(content, { warnings })} save={save} />);
    const email = screen.getByLabelText('Email');

    expect(email).toBeInvalid();
    expect(email).toHaveAccessibleDescription(/No parece un email completo/);
    expect(screen.getByLabelText('Nombre completo')).toBeValid();

    await userEvent.type(email, 'example.com');
    expect(email).toBeValid();
    await saved();
    expect(sent).toHaveLength(1);
  });

  it('un link con http:// pide cambiarlo por https://, en vez de decir que no es un link', async () => {
    const links = ['http://ana.example.com', 'ana'].map((url, index) => ({ id: `link-${index}`, label: '', url }));
    const warnings = links.map((_, index) => ({
      field: `content.contact.links.${index}.url`,
      code: 'invalid' as const,
      detail: '',
    }));
    const content = { ...emptyContent, contact: { ...emptyContent.contact, links } };
    render(<CvEditor cv={cvWith(content, { warnings })} save={unreachable} />);

    expect(screen.getByLabelText('Link 1')).toHaveAccessibleDescription(/Cambiá http:\/\/ por https:\/\//);
    expect(screen.getByLabelText('Link 2')).toHaveAccessibleDescription(/No parece un link/);
  });

  it('al quitar un link lo anuncia, y las regiones que anuncian están desde el principio', async () => {
    render(<CvEditor cv={cvWith(fullContent)} save={unreachable} />);
    const regions = [...document.querySelectorAll('[role="status"], [aria-live]')];
    // `display: none` saca la región del árbol de accesibilidad: al aparecer junto con su texto puede no anunciarse.
    for (const region of regions) expect(region).not.toHaveClass(/hidden/);

    await userEvent.click(screen.getByRole('button', { name: 'Quitar link 2' }));
    const announcement = screen.getByText('Se quitó el link 2. Queda 1.');
    expect(regions).toContain(announcement);
    await userEvent.click(screen.getByRole('button', { name: 'Quitar link 1' }));
    expect(announcement).toHaveTextContent('Se quitó el link 1. Quedan 0.');
  });

  it('si el guardado falla dice qué pasó, conserva lo tipeado y se puede reintentar', async () => {
    const { save } = recordingSave();
    let attempts = 0;
    render(
      <CvEditor cv={cvWith(emptyContent)} save={(input) => (attempts++ === 0 ? unreachable(input) : save(input))} />,
    );
    await userEvent.type(summaryField(), 'Backend.');

    const retry = await screen.findByRole('button', { name: 'Reintentar' }, { timeout: 3000 });
    expect(indicator()).toHaveTextContent('Sin guardar. No se pudo conectar con Apply Lane.');
    expect(summaryField()).toHaveValue('Backend.');

    await userEvent.click(retry);
    await saved();
  });

  it('si el CV cambió en otra pestaña lo avisa y ofrece recargarlo', async () => {
    render(<CvEditor cv={cvWith(emptyContent)} save={rejecting('conflict')} />);
    await userEvent.type(summaryField(), 'Backend.');

    expect(await screen.findByRole('button', { name: 'Recargar CV' }, { timeout: 3000 })).toBeInTheDocument();
    expect(indicator()).toHaveTextContent('Este CV cambió en otra pestaña');
    expect(summaryField()).toHaveValue('Backend.');
  });
});

describe('Lo que quedó sin guardar fuera del editor', () => {
  it('se avisa en cualquier pantalla, con cómo volver o descartarlo', async () => {
    const cv = cvWith(emptyContent, { name: 'Backend' });
    const { rerender } = render(<CvEditor cv={cv} save={unreachable} />);
    await userEvent.type(summaryField(), 'Backend.');
    await screen.findByText(/^Sin guardar\./, undefined, { timeout: 3000 });

    rerender(<h1>Ofertas</h1>);
    expect(await screen.findByText(/Hay cambios sin guardar en «Backend»/)).toHaveTextContent('Se reintenta solo.');
    expect(screen.getByRole('link', { name: 'Volver al CV' })).toHaveAttribute('href', window.location.pathname);

    rerender(<CvEditor cv={cv} save={unreachable} />);
    expect(summaryField()).toHaveValue('Backend.');
    expect(screen.queryByText(/Hay cambios sin guardar en/)).not.toBeInTheDocument();

    rerender(<h1>Ofertas</h1>);
    await userEvent.click(await screen.findByRole('button', { name: 'Descartar cambios' }));
    expect(screen.queryByText(/Hay cambios sin guardar en/)).not.toBeInTheDocument();
  });
});

describe('Salir del editor con cambios sin guardar', () => {
  const closeTab = () => {
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  };
  const setUp = (save: SaveContent) =>
    render(
      <>
        <Link href="/job-postings">Ofertas</Link>
        <CvEditor cv={cvWith(emptyContent)} save={save} />
      </>,
    );
  const follow = () => fireEvent.click(screen.getByRole('link', { name: 'Ofertas' }));

  it('cerrar la pestaña avisa solo si hay algo sin guardar', async () => {
    const { save } = recordingSave();
    setUp(save);
    expect(closeTab()).toBe(false);

    await userEvent.type(summaryField(), 'B');
    expect(closeTab()).toBe(true);

    await saved();
    expect(closeTab()).toBe(false);
  });

  it('un link de la app guarda lo que falta y sigue, sin preguntar', async () => {
    const { sent, save } = recordingSave();
    setUp(save);
    await userEvent.type(summaryField(), 'Backend.');

    expect(follow()).toBe(false);

    await waitFor(() => expect(router.push).toHaveBeenCalledWith('/job-postings'));
    expect(sent.at(-1)!.content.summary!.text).toBe('Backend.');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('si no se puede guardar avisa, y se puede seguir editando o salir igual', async () => {
    setUp(unreachable);
    await userEvent.type(summaryField(), 'Backend.');

    follow();
    const dialog = await screen.findByRole('dialog', { name: 'Hay cambios sin guardar' });
    expect(router.push).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Seguir editando' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(summaryField()).toHaveValue('Backend.');

    follow();
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Salir sin guardar' }));
    expect(router.push).toHaveBeenCalledWith('/job-postings');
    expect(closeTab()).toBe(false);
  });

  it('mientras el guardado tarda pregunta, y si termina sigue solo', async () => {
    let answer: () => void = () => {};
    const { save } = recordingSave();
    setUp(async (input) => {
      await new Promise<void>((resolve) => {
        answer = resolve;
      });
      return save(input);
    });
    await userEvent.type(summaryField(), 'Backend.');

    follow();
    await screen.findByRole('dialog');
    await act(async () => answer());

    await waitFor(() => expect(router.push).toHaveBeenCalledWith('/job-postings'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
