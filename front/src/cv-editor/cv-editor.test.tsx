import { act, cleanup, fireEvent, render as renderBare, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Link from 'next/link';
import { Suspense, type ReactElement, type ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BaseCv, CvContent, Language } from '@/api/client';
import { ApiError, type ProblemCode } from '@/api/problem';
import { failure } from '@/api/result';
import { CvEditor } from './cv-editor';
import { CvSessionsProvider } from './cv-sessions';
import type { SaveContent } from './save-content';
import { baseCv, emptyContent, fullContent } from './test-content';

let nextId = 0;
const router = { push: vi.fn(), prefetch: vi.fn(), refresh: vi.fn() };
vi.mock('next/navigation', async (original) => ({ ...(await original<object>()), useRouter: () => router }));

let nextTest = 0;

/** El proveedor vive en el layout de la app. Las sesiones siguen vivas al desmontar: las de otro test no responden. */
function render(ui: ReactElement, save: SaveContent = unreachable) {
  const test = nextTest;
  const saveInThisTest: SaveContent = async (id, input) => {
    const result = await save(id, input);
    return test === nextTest ? result : new Promise(() => {});
  };
  const wrapper = ({ children }: { children: ReactNode }) => (
    <CvSessionsProvider save={saveInThisTest}>{children}</CvSessionsProvider>
  );
  return renderBare(ui, { wrapper });
}

let previews: { language: Language; content: CvContent }[];

beforeEach(() => {
  previews = [];
  router.push.mockReset();
  router.refresh.mockReset();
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
  nextTest++;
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
  const save: SaveContent = async (_id, input) => {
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
    render(<CvEditor cv={cvWith(emptyContent)} />, save);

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
    render(<CvEditor cv={cvWith(fullContent)} />, save);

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

  it('agrega, edita, reordena y borra links; cada uno conserva su id', async () => {
    const { sent, save } = recordingSave();
    render(<CvEditor cv={cvWith(fullContent)} />, save);
    const [linkedIn, gitHub] = fullContent.contact.links;

    await userEvent.click(screen.getByRole('button', { name: 'Agregar link' }));
    expect(screen.getByRole('textbox', { name: 'Link 3' })).toHaveFocus();
    await userEvent.keyboard('ana.example.com');
    await userEvent.click(screen.getByRole('button', { name: 'Subir link 3' }));
    expect(screen.getByRole('textbox', { name: 'Link 2' })).toHaveValue('ana.example.com');
    expect(screen.getByText('Link en la posición 2 de 3.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Borrar link 1' }));
    expect(screen.getByRole('listitem', { name: 'Link 1' })).toHaveFocus();
    await userEvent.type(screen.getByRole('textbox', { name: 'Link 2' }), '/cv');
    await saved();

    expect(sent.at(-1)!.content.contact.links).toEqual([
      { id: expect.not.stringMatching(linkedIn!.id), label: '', url: 'ana.example.com' },
      { ...gitHub, url: `${gitHub!.url}/cv` },
    ]);
  });

  it('no hay dos botones con el mismo nombre, aunque se repitan los bullets, las skills y los títulos', () => {
    const item = (title: string) => ({ id: crypto.randomUUID(), title, bullets: bullets() });
    const bullets = () => ['Uno', 'Dos'].map((text) => ({ id: crypto.randomUUID(), text }));
    const customSections = ['Premios', 'Premios'].map((title) => ({
      id: crypto.randomUUID(),
      title,
      items: [item('A'), item('B')],
    }));
    render(<CvEditor cv={cvWith({ ...fullContent, customSections })} />);

    const names = screen
      .getAllByRole('button')
      .map((button) => button.getAttribute('aria-label') ?? button.textContent);

    expect(names).toContain('Borrar bullet 1 de puesto 2');
    expect(names.filter((name, index) => names.indexOf(name) !== index)).toEqual([]);
  });

  it('al abrir marca los avisos que trae el CV, y se van al corregir el campo', async () => {
    const content = { ...emptyContent, contact: { fullName: 'Ana', email: 'ana@', links: [] } };
    const warnings = [{ field: 'content.contact.email', code: 'invalid' as const, detail: '' }];
    const { sent, save } = recordingSave();
    render(<CvEditor cv={cvWith(content, { warnings })} />, save);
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
    render(<CvEditor cv={cvWith(content, { warnings })} />);

    expect(screen.getByRole('textbox', { name: 'Link 1' })).toHaveAccessibleDescription(
      /Cambiá http:\/\/ por https:\/\//,
    );
    expect(screen.getByRole('textbox', { name: 'Link 2' })).toHaveAccessibleDescription(/No parece un link/);
  });

  it('al borrar un link lo anuncia, y las regiones que anuncian están desde el principio', async () => {
    render(<CvEditor cv={cvWith(fullContent)} />);
    const regions = [...document.querySelectorAll('[role="status"], [aria-live]')];
    // `display: none` saca la región del árbol de accesibilidad: al aparecer junto con su texto puede no anunciarse.
    for (const region of regions) expect(region).not.toHaveClass(/hidden/);

    await userEvent.click(screen.getByRole('button', { name: 'Borrar link 2' }));
    const announcement = screen.getByText('Borraste link 2. Queda 1.').closest('[role="status"]')!;
    expect(regions).toContain(announcement);
    await userEvent.click(screen.getByRole('button', { name: 'Borrar link 1' }));
    expect(announcement).toHaveTextContent('Borraste link 1. Quedan 0.');
  });

  it('si el guardado falla dice qué pasó, conserva lo tipeado y se puede reintentar', async () => {
    const { save } = recordingSave();
    let attempts = 0;
    render(<CvEditor cv={cvWith(emptyContent)} />, (id, input) => (attempts++ === 0 ? unreachable : save)(id, input));
    await userEvent.type(summaryField(), 'Backend.');

    const retry = await screen.findByRole('button', { name: 'Reintentar' }, { timeout: 3000 });
    expect(indicator()).toHaveTextContent('Sin guardar. No se pudo conectar con Apply Lane.');
    expect(summaryField()).toHaveValue('Backend.');

    await userEvent.click(retry);
    await saved();
  });

  it('si el CV cambió en otra pestaña lo avisa y ofrece recargarlo', async () => {
    render(<CvEditor cv={cvWith(emptyContent)} />, rejecting('conflict'));
    await userEvent.type(summaryField(), 'Backend.');

    expect(await screen.findByRole('button', { name: 'Recargar CV' }, { timeout: 3000 })).toBeInTheDocument();
    expect(indicator()).toHaveTextContent('Este CV cambió en otra pestaña');
    expect(summaryField()).toHaveValue('Backend.');
  });

  it('si el CV se borró en otra pestaña lo dice, deja copiar lo escrito y lleva a la lista', async () => {
    render(<CvEditor cv={cvWith(emptyContent)} />, rejecting('not_found'));
    await userEvent.type(summaryField(), 'Backend.');

    const leave = await screen.findByRole('button', { name: 'Ir a CVs base' }, { timeout: 3000 });
    expect(indicator()).toHaveTextContent('Sin guardar. Este CV se borró y ya no se guarda.');
    expect(summaryField()).toHaveValue('Backend.');

    await userEvent.click(leave);
    expect(router.push).toHaveBeenCalledWith('/base-cvs');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(sessionStorage).toHaveLength(0);
  });
});

describe('Un CV borrado en otra pestaña', () => {
  it('al salir del editor por cualquier lado, lo que muestra el resto de la app se vuelve a leer', async () => {
    const { rerender } = render(<CvEditor cv={cvWith(emptyContent)} />, rejecting('not_found'));
    await userEvent.type(summaryField(), 'Backend.');
    await screen.findByRole('button', { name: 'Ir a CVs base' }, { timeout: 3000 });
    // Releer la página abierta la cambiaría por «no encontrada», con lo escrito adentro.
    expect(router.refresh).not.toHaveBeenCalled();

    rerender(<h1>Ofertas</h1>);

    expect(router.refresh).toHaveBeenCalledOnce();
  });
});

describe('Lo que quedó sin guardar fuera del editor', () => {
  it('si el CV se borró, no ofrece volver a él', async () => {
    const { rerender } = render(<CvEditor cv={cvWith(emptyContent, { name: 'Backend' })} />, rejecting('not_found'));
    await userEvent.type(summaryField(), 'Backend.');
    await screen.findByText(/^Sin guardar\./, undefined, { timeout: 3000 });

    rerender(<h1>Ofertas</h1>);

    expect(await screen.findByText('Los últimos cambios de «Backend» no se guardaron: ese CV se borró.')).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Volver al CV' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Entendido' }));
    expect(screen.queryByText(/«Backend»/)).not.toBeInTheDocument();
  });

  it('se avisa en cualquier pantalla, con cómo volver o descartarlo', async () => {
    const cv = cvWith(emptyContent, { name: 'Backend' });
    const { rerender } = render(<CvEditor cv={cv} />);
    await userEvent.type(summaryField(), 'Backend.');
    await screen.findByText(/^Sin guardar\./, undefined, { timeout: 3000 });

    rerender(<h1>Ofertas</h1>);
    expect(await screen.findByText(/Hay cambios sin guardar en «Backend»/)).toHaveTextContent('Se reintenta solo.');
    expect(screen.getByRole('link', { name: 'Volver al CV' })).toHaveAttribute('href', `/base-cvs/${cv.id}`);

    rerender(<CvEditor cv={cv} />);
    expect(summaryField()).toHaveValue('Backend.');
    expect(screen.queryByText(/Hay cambios sin guardar en/)).not.toBeInTheDocument();

    rerender(<h1>Ofertas</h1>);
    await userEvent.click(await screen.findByRole('button', { name: 'Descartar cambios' }));
    expect(screen.queryByText(/Hay cambios sin guardar en/)).not.toBeInTheDocument();
  });
});

describe('Después de recargar', () => {
  const draft = (id: string, text: string, change: object = {}) => {
    const content = { ...emptyContent, summary: { id: 's', text } };
    sessionStorage.setItem(
      `cv-draft:${id}`,
      JSON.stringify({ name: 'Backend', revision: 1, content, settled: emptyContent, ...change }),
    );
  };

  it('en otra pantalla, avisa de lo que sigue sin poder guardarse y al cerrar pregunta', async () => {
    draft('cv-pendiente', 'Importante');
    render(<h1>Ofertas</h1>);

    expect(await screen.findByText(/Hay cambios sin guardar en «Backend»/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver al CV' })).toHaveAttribute('href', '/base-cvs/cv-pendiente');
    const closing = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(closing);
    expect(closing.defaultPrevented).toBe(true);
  });

  it('el editor muestra lo que faltaba guardar, aunque se haya hidratado con lo del servidor', async () => {
    const cv = cvWith(emptyContent);
    // Un link de más cambia la estructura: el valor de un campo no cuenta como diferencia al hidratar.
    const links = [{ id: 'l', label: '', url: 'example.com' }];
    const contact = { ...emptyContent.contact, links };
    draft(cv.id, '', { content: { ...emptyContent, contact, summary: { id: 's', text: 'Importante' } } });
    const { sent, save } = recordingSave();
    const app = (
      <CvSessionsProvider save={save}>
        {/* Como en la app, por `loading.tsx`: se hidrata después del proveedor, que ya retomó el borrador. */}
        <Suspense>
          <CvEditor cv={cv} />
        </Suspense>
      </CvSessionsProvider>
    );
    const container = document.body.appendChild(document.createElement('div'));
    container.innerHTML = renderToString(app);
    const onRecoverableError = vi.fn();

    renderBare(app, { container, hydrate: true, onRecoverableError });

    await waitFor(() => expect(summaryField()).toHaveValue('Importante'));
    await saved();
    expect(sent).toHaveLength(1);
    expect(onRecoverableError).not.toHaveBeenCalled();
  });

  it.each([
    ['de otra versión del esquema', { content: { ...emptyContent, schemaVersion: 2 } }],
    ['sin una sección', { content: { ...emptyContent, experience: undefined } }],
    ['de otra versión de la app', { settled: undefined }],
  ])('un borrador %s no rompe el editor ni se borra sin decirlo', async (_case, change) => {
    const cv = cvWith(fullContent);
    draft(cv.id, 'Importante', change);
    render(<CvEditor cv={cv} />);

    expect(summaryField()).toHaveValue(fullContent.summary!.text);
    expect(screen.getByText(/No pudimos recuperar los cambios sin guardar de «Backend»/)).toBeInTheDocument();
    expect(sessionStorage).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Entendido' }));
    expect(screen.queryByText(/No pudimos recuperar/)).not.toBeInTheDocument();
    expect(sessionStorage).toHaveLength(0);
  });
});

describe('Salir del editor con cambios sin guardar', () => {
  const closeTab = () => {
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  };
  const setUp = (save: SaveContent, content = emptyContent) =>
    render(
      <>
        <Link href="/job-postings">Ofertas</Link>
        <CvEditor cv={cvWith(content)} />
      </>,
      save,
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
  });

  it('mientras el guardado tarda pregunta, y si termina sigue solo', async () => {
    let answer: () => void = () => {};
    const { save } = recordingSave();
    setUp(async (id, input) => {
      await new Promise<void>((resolve) => {
        answer = resolve;
      });
      return save(id, input);
    });
    await userEvent.type(summaryField(), 'Backend.');

    follow();
    await screen.findByRole('dialog');
    await act(async () => answer());

    await waitFor(() => expect(router.push).toHaveBeenCalledWith('/job-postings'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  describe('con una fecha a medio escribir', () => {
    const withJob = { ...emptyContent, experience: [fullContent.experience[0]!] };
    const year = () => screen.getByRole('textbox', { name: 'Año de inicio' });
    const dialog = () => screen.findByRole('dialog', { name: 'Hay una fecha sin completar' });

    it('no dice «Guardado», y pregunta antes de salir por un link y al cerrar la pestaña', async () => {
      const { sent, save } = recordingSave();
      setUp(save, withJob);
      const start = (year() as HTMLInputElement).value;
      await userEvent.type(year(), '{Backspace}');

      expect(screen.getByText('Falta completar una fecha')).toBeInTheDocument();
      expect(screen.queryByText('Guardado')).not.toBeInTheDocument();
      expect(closeTab()).toBe(true);
      expect(follow()).toBe(false);
      await userEvent.click(within(await dialog()).getByRole('button', { name: 'Seguir editando' }));
      expect(router.push).not.toHaveBeenCalled();
      expect(year()).toHaveValue(start.slice(0, 3));

      follow();
      await userEvent.click(within(await dialog()).getByRole('button', { name: 'Salir sin guardar' }));
      expect(router.push).toHaveBeenCalledWith('/job-postings');
      expect(closeTab()).toBe(false);
      expect(sent).toEqual([]);
    });

    it('al completarla o deshacerla se sale sin preguntar', async () => {
      const { save } = recordingSave();
      setUp(save, withJob);
      await userEvent.type(year(), '{Backspace}');
      await userEvent.click(screen.getByRole('button', { name: /^Deshacer/ }));

      expect(closeTab()).toBe(false);
      expect(screen.getByText('Guardado')).toBeInTheDocument();

      await userEvent.clear(year());
      await userEvent.type(year(), '2019');
      await saved();
      expect(closeTab()).toBe(false);
    });

    it('lo demás que falta guardar se guarda igual, y después pregunta por la fecha', async () => {
      const { sent, save } = recordingSave();
      setUp(save, withJob);
      await userEvent.type(summaryField(), 'Backend.');
      await userEvent.type(year(), '{Backspace}');

      follow();

      await dialog();
      expect(sent.at(-1)!.content.summary!.text).toBe('Backend.');
      expect(router.push).not.toHaveBeenCalled();
    });
  });
});
