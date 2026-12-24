import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BaseCvChange, BaseCvSummary } from '@/api/client';
import { ApiError, type ProblemCode } from '@/api/problem';
import { failure } from '@/api/result';
import { CvSessionsProvider, useCvSessions } from '@/cv-editor/cv-sessions';
import type { SaveContent } from '@/cv-editor/save-content';
import type { Sessions } from '@/cv-editor/sessions';
import { baseCv as openedCv } from '@/cv-editor/test-content';
import { ButtonLink } from '@/ui/button';
import { BaseCvList, type BaseCvActions } from './base-cv-list';

const cv = (id: string, name: string, change: Partial<BaseCvSummary> = {}): BaseCvSummary => ({
  id,
  name,
  language: 'es',
  updatedAt: '2026-12-20T15:00:00.000Z',
  ...change,
});
const backend = cv('b1', 'Backend');
const data = cv('b2', 'Datos');
const mobile = cv('b3', 'Mobile');

const problem = (code: ProblemCode, field?: string) =>
  failure(
    new ApiError(400, {
      status: 400,
      code,
      title: '',
      detail: '',
      errors: field ? [{ field, code: 'required', detail: '' }] : [],
    }),
  );

let sessions: Sessions;

/** La página con un back de mentira: cada acción que sale bien trae la lista nueva, como `refresh()`. */
function renderPage(initial: BaseCvSummary[], override: Partial<BaseCvActions> = {}, save?: SaveContent) {
  const calls: unknown[] = [];
  function Page() {
    const [baseCvs, setBaseCvs] = useState(initial);
    sessions = useCvSessions();
    const actions: BaseCvActions = {
      async update(id, change) {
        calls.push(['update', id, change]);
        const updated = { ...baseCvs.find((item) => item.id === id)!, ...change };
        setBaseCvs([updated, ...baseCvs.filter((item) => item.id !== id)]);
        return { ok: true, data: updated };
      },
      async duplicate(id, form) {
        const change = Object.fromEntries(form) as Pick<BaseCvSummary, 'name' | 'language'>;
        calls.push(['duplicate', id, change]);
        const created = cv('new', change.name, change);
        setBaseCvs([created, ...baseCvs]);
        return { ok: true, data: created };
      },
      async remove(id) {
        calls.push(['remove', id]);
        setBaseCvs(baseCvs.filter((item) => item.id !== id));
        return { ok: true, data: undefined };
      },
      ...override,
    };
    return (
      <BaseCvList
        baseCvs={baseCvs}
        actions={actions}
        empty={<ButtonLink href="/base-cvs/new">Nuevo CV base</ButtonLink>}
      />
    );
  }
  render(
    <CvSessionsProvider save={save}>
      <Page />
    </CvSessionsProvider>,
  );
  return { calls };
}

const menuOf = (name: string) => screen.getByRole('button', { name: `Más acciones de «${name}»` });
async function choose(name: string, action: string) {
  await userEvent.click(menuOf(name));
  await userEvent.click(screen.getByRole('menuitem', { name: action }));
  return screen.getByRole('dialog');
}
const submit = (dialog: HTMLElement, name: string) => userEvent.click(within(dialog).getByRole('button', { name }));
const names = () =>
  within(screen.getByRole('list', { name: 'CVs base' }))
    .getAllByRole('link')
    .map((link) => link.textContent);

beforeEach(() => {
  // jsdom no implementa los diálogos modales.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
});
afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

describe('Menú de un CV base', () => {
  it('se usa solo con el teclado', async () => {
    renderPage([backend, data]);
    menuOf('Datos').focus();

    await userEvent.keyboard('{Enter}');
    const items = screen.getAllByRole('menuitem');
    expect(items.map((item) => item.textContent)).toEqual(['Cambiar nombre o idioma', 'Duplicar', 'Borrar']);
    expect(items[0]).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}');
    expect(items[2]).toHaveFocus();
    await userEvent.keyboard('{Home}{ArrowDown}');
    expect(items[1]).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(menuOf('Datos')).toHaveFocus();

    await userEvent.keyboard('{Enter}{End}{Enter}');
    expect(screen.getByRole('dialog', { name: '¿Borrar «Datos»?' })).toBeInTheDocument();
  });
});

describe('Cambiar nombre o idioma', () => {
  it('parte de los datos actuales, manda los nuevos y deja el foco en su tarjeta', async () => {
    const { calls } = renderPage([backend, data]);
    const dialog = await choose('Datos', 'Cambiar nombre o idioma');
    const name = within(dialog).getByLabelText('Nombre');
    expect(name).toHaveValue('Datos');
    expect(within(dialog).getByLabelText('Idioma del CV')).toHaveValue('es');

    await userEvent.clear(name);
    await userEvent.type(name, 'Datos en inglés');
    await userEvent.selectOptions(within(dialog).getByLabelText('Idioma del CV'), 'Inglés');
    await submit(dialog, 'Guardar cambios');

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(calls).toEqual([['update', 'b2', { name: 'Datos en inglés', language: 'en' }]]);
    expect(names()).toEqual(['Datos en inglés', 'Backend']);
    expect(screen.getByRole('link', { name: 'Datos en inglés' })).toHaveFocus();
  });

  it.each<[string, BaseCvChange]>([
    ['el nombre', { name: 'Datos senior' }],
    ['el idioma', { language: 'en' }],
    ['nada', {}],
  ])('si cambia solo %s, manda solo eso: lo demás puede ser viejo', async (_, change) => {
    const { calls } = renderPage([data]);
    const dialog = await choose('Datos', 'Cambiar nombre o idioma');
    if (change.name) await userEvent.type(within(dialog).getByLabelText('Nombre'), ' senior');
    if (change.language) await userEvent.selectOptions(within(dialog).getByLabelText('Idioma del CV'), 'Inglés');
    await submit(dialog, 'Guardar cambios');

    await waitFor(() => expect(calls).toEqual([['update', 'b2', change]]));
  });

  it('con el nombre vacío lo marca en el campo y la lista queda igual', async () => {
    renderPage([backend], { update: async () => problem('validation_failed', 'name') });
    const dialog = await choose('Backend', 'Cambiar nombre o idioma');
    await userEvent.clear(within(dialog).getByLabelText('Nombre'));
    await submit(dialog, 'Guardar cambios');

    await waitFor(() => expect(within(dialog).getByLabelText('Nombre')).toBeInvalid());
    expect(within(dialog).getByLabelText('Nombre')).toHaveAccessibleDescription(/Completá este campo\./);
    expect(names()).toEqual(['Backend']);
  });
});

describe('Duplicar', () => {
  it('propone el nombre con «(duplicado)», editable, y deja el foco en el nuevo', async () => {
    const { calls } = renderPage([backend, data]);
    const dialog = await choose('Datos', 'Duplicar');
    const name = within(dialog).getByLabelText('Nombre');
    expect(name).toHaveValue('Datos (duplicado)');

    await userEvent.clear(name);
    await userEvent.type(name, 'Data');
    await userEvent.selectOptions(within(dialog).getByLabelText('Idioma del CV'), 'Inglés');
    await submit(dialog, 'Duplicar CV base');

    await waitFor(() => expect(screen.getByRole('link', { name: 'Data' })).toHaveFocus());
    expect(calls).toEqual([['duplicate', 'b2', { name: 'Data', language: 'en' }]]);
    expect(names()).toEqual(['Data', 'Backend', 'Datos']);
  });

  it('con un nombre larguísimo, el propuesto entra en el máximo', async () => {
    renderPage([cv('b1', 'a'.repeat(200))]);
    const dialog = await choose('a'.repeat(200), 'Duplicar');

    const { value } = within(dialog).getByLabelText<HTMLInputElement>('Nombre');
    expect(value).toHaveLength(200);
    expect(value).toMatch(/a \(duplicado\)$/);
  });
});

describe('Borrar', () => {
  it('pide confirmación nombrando el CV, y cancelar no borra', async () => {
    const { calls } = renderPage([backend]);
    const dialog = await choose('Backend', 'Borrar');
    expect(dialog).toHaveAccessibleName('¿Borrar «Backend»?');
    expect(dialog).toHaveAccessibleDescription(
      'Se borran el CV, sus análisis y los PDF que Apply Lane guardó al exportarlo. No se puede deshacer.',
    );

    await submit(dialog, 'Cancelar');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(calls).toEqual([]);
    expect(names()).toEqual(['Backend']);
  });

  it.each([
    ['uno del medio deja el foco en el que ocupa su lugar', 'Datos', 'Mobile'],
    ['el último de la lista deja el foco en el anterior', 'Mobile', 'Datos'],
  ])('%s', async (_, removed, focused) => {
    renderPage([backend, data, mobile]);
    await submit(await choose(removed, 'Borrar'), 'Borrar CV base');

    await waitFor(() => expect(screen.getByRole('link', { name: focused })).toHaveFocus());
    expect(names()).not.toContain(removed);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('el único que quedaba muestra el estado vacío, con el foco en cómo crear otro', async () => {
    renderPage([backend]);
    await submit(await choose('Backend', 'Borrar'), 'Borrar CV base');

    await waitFor(() => expect(screen.getByRole('link', { name: 'Nuevo CV base' })).toHaveFocus());
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });
});

describe('Si algo falla', () => {
  it.each([
    ['Cambiar nombre o idioma', 'Guardar cambios', 'update'],
    ['Duplicar', 'Duplicar CV base', 'duplicate'],
    ['Borrar', 'Borrar CV base', 'remove'],
  ])('«%s» lo dice en el diálogo, la lista queda igual y se puede reintentar', async (action, button, name) => {
    const attempt = vi.fn(async () => problem('internal_error'));
    renderPage([backend, data], { [name]: attempt });
    const dialog = await choose('Datos', action);
    await submit(dialog, button);

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Algo falló en Apply Lane.');
    expect(names()).toEqual(['Backend', 'Datos']);
    await submit(dialog, button);
    await waitFor(() => expect(attempt).toHaveBeenCalledTimes(2));
  });

  it('si el CV ya no existe lo dice, aunque su tarjeta se vaya de la lista', async () => {
    let refresh = () => {};
    function Page() {
      const [baseCvs, setBaseCvs] = useState([backend, data]);
      refresh = () => setBaseCvs([backend]);
      const update = async () => {
        refresh();
        return problem('not_found');
      };
      return <BaseCvList baseCvs={baseCvs} actions={{ update } as unknown as BaseCvActions} empty={null} />;
    }
    render(
      <CvSessionsProvider>
        <Page />
      </CvSessionsProvider>,
    );
    const dialog = await choose('Datos', 'Cambiar nombre o idioma');
    await submit(dialog, 'Guardar cambios');

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Este CV ya no existe: se borró en otra pestaña.',
    );
    expect(names()).toEqual(['Backend']);
    await submit(dialog, 'Cancelar');
    expect(screen.getByRole('link', { name: 'Backend' })).toHaveFocus();
  });
});

it('si se pierde la respuesta al duplicar, dice que puede haberse duplicado', async () => {
  renderPage([backend], { duplicate: async () => failure(new TypeError('fetch failed')) });
  const dialog = await choose('Backend', 'Duplicar');
  await submit(dialog, 'Duplicar CV base');

  expect(await within(dialog).findByRole('alert')).toHaveTextContent('Puede que el CV se haya duplicado igual');
});

describe('Con cambios del CV sin guardar', () => {
  const unreachable: SaveContent = async () => failure(new TypeError('fetch failed'));

  /** Como si se hubiera salido del editor sin poder guardar. */
  async function leaveUnsaved() {
    act(() => {
      const session = sessions.open({ ...openedCv, id: 'b2', name: 'Datos' });
      session.document.change((content) => ({ ...content, contact: { fullName: 'Ana', links: [] } }));
      session.autosave.flush();
    });
    await screen.findByText(/Hay cambios sin guardar en «Datos»/);
  }

  it.each([
    ['duplicarlo', 'Duplicar', 'Duplicar CV base', undefined],
    ['cambiarle el idioma', 'Cambiar nombre o idioma', 'Guardar cambios', 'Inglés'],
  ])('%s no parte de una versión vieja: dice qué hacer', async (_, action, button, language) => {
    const { calls } = renderPage([backend, data], {}, unreachable);
    await leaveUnsaved();
    const dialog = await choose('Datos', action);
    if (language) await userEvent.selectOptions(within(dialog).getByLabelText('Idioma del CV'), language);
    await submit(dialog, button);

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Este CV tiene cambios sin guardar.');
    expect(calls).toEqual([]);
  });

  it('se puede renombrar, y el aviso dice el nombre nuevo', async () => {
    renderPage([backend, data], {}, unreachable);
    await leaveUnsaved();
    const dialog = await choose('Datos', 'Cambiar nombre o idioma');
    await userEvent.type(within(dialog).getByLabelText('Nombre'), ' junior');
    await submit(dialog, 'Guardar cambios');

    expect(await screen.findByText(/Hay cambios sin guardar en «Datos junior»/)).toBeInTheDocument();
  });

  it('borrarlo se lleva el aviso y el borrador', async () => {
    renderPage([backend, data], {}, unreachable);
    await leaveUnsaved();
    expect(sessionStorage).toHaveLength(1);

    await submit(await choose('Datos', 'Borrar'), 'Borrar CV base');

    await waitFor(() => expect(names()).toEqual(['Backend']));
    expect(screen.queryByText(/sin guardar/)).not.toBeInTheDocument();
    expect(sessionStorage).toHaveLength(0);
  });
});

describe('Mientras se espera', () => {
  /** Una promesa que se resuelve a mano. */
  function deferred<T>() {
    let resolve: (value: T) => void = () => {};
    const promise = new Promise<T>((done) => (resolve = done));
    return { promise, resolve };
  }
  type Saved = Awaited<ReturnType<SaveContent>>;
  const saved: Saved = { ok: true, data: { revision: 5, updatedAt: '2026-12-24T12:00:00.000Z', warnings: [] } };

  function editDatos() {
    act(() => {
      const session = sessions.open({ ...openedCv, id: 'b2', name: 'Datos' });
      session.document.change((content) => ({ ...content, contact: { fullName: 'Ana', links: [] } }));
      session.autosave.flush();
    });
  }

  it.each([
    ['duplicar', 'Duplicar', 'Duplicar CV base'],
    ['cambiar el idioma', 'Cambiar nombre o idioma', 'Guardar cambios'],
  ])('al guardado, cancelar es no %s, aunque después se guarde', async (_, action, button) => {
    const saving = deferred<Saved>();
    const { calls } = renderPage([backend, data], {}, () => saving.promise);
    editDatos();
    const dialog = await choose('Datos', action);
    await userEvent.selectOptions(within(dialog).getByLabelText('Idioma del CV'), 'Inglés');
    await submit(dialog, button);
    expect(within(dialog).getByRole('button', { name: 'Guardando el CV' })).toHaveAttribute('aria-disabled', 'true');

    await submit(dialog, 'Cancelar');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await act(async () => saving.resolve(saved));

    expect(calls).toEqual([]);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('al guardado, cuando termina se duplica', async () => {
    const saving = deferred<Saved>();
    const { calls } = renderPage([backend, data], {}, () => saving.promise);
    editDatos();
    await submit(await choose('Datos', 'Duplicar'), 'Duplicar CV base');
    expect(calls).toEqual([]);

    await act(async () => saving.resolve(saved));

    await waitFor(() => expect(screen.getByRole('link', { name: 'Datos (duplicado)' })).toHaveFocus());
  });

  it('cancelar un duplicado que esperaba y borrar ese CV no deja nada colgado', async () => {
    renderPage([backend, data], {}, () => new Promise(() => {}));
    editDatos();
    const dialog = await choose('Datos', 'Duplicar');
    await submit(dialog, 'Duplicar CV base');
    await submit(dialog, 'Cancelar');

    await submit(await choose('Datos', 'Borrar'), 'Borrar CV base');

    await waitFor(() => expect(names()).toEqual(['Backend']));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it.each([
    ['Cambiar nombre o idioma', 'Guardar cambios', 'update'],
    ['Duplicar', 'Duplicar CV base', 'duplicate'],
    ['Borrar', 'Borrar CV base', 'remove'],
  ])('a que conteste el back, «%s» ya no se cancela; si falla, sí', async (action, button, name) => {
    const answer = deferred<ReturnType<typeof problem>>();
    renderPage([backend, data], { [name]: () => answer.promise });
    const dialog = await choose('Datos', action);
    await submit(dialog, button);
    expect(within(dialog).getByRole('button', { name: 'Cancelar' })).toBeDisabled();

    await act(async () => answer.resolve(problem('internal_error')));

    expect(await within(dialog).findByRole('alert')).toBeInTheDocument();
    await submit(dialog, 'Cancelar');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it.each([
    ['Cambiar nombre o idioma', 'Guardar cambios', 'update'],
    ['Duplicar', 'Duplicar CV base', 'duplicate'],
    ['Borrar', 'Borrar CV base', 'remove'],
  ])('si nadie contesta, «%s» vence y se puede salir', async (action, button, name) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      renderPage([backend, data], { [name]: () => new Promise(() => {}) });
      const dialog = await choose('Datos', action);
      await submit(dialog, button);

      await act(() => vi.advanceTimersByTimeAsync(30_000));

      expect(within(dialog).getByRole('alert')).toHaveTextContent('Apply Lane tardó demasiado en responder.');
      expect(within(dialog).queryByRole('button', { name: button })).not.toBeInTheDocument();
      await submit(dialog, 'Cancelar');
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('si el navegador cierra el diálogo igual, lo que termina no cierra el de otro CV', async () => {
    const answer = deferred<{ ok: true; data: undefined }>();
    renderPage([backend, data], { remove: () => answer.promise });
    const first = await choose('Datos', 'Borrar');
    await submit(first, 'Borrar CV base');
    act(() => (first as HTMLDialogElement).close());
    const second = await choose('Backend', 'Duplicar');

    await act(async () => answer.resolve({ ok: true, data: undefined }));

    expect(second).toBeInTheDocument();
  });

  it('Tab cierra el menú y sigue en la tarjeta siguiente; con Shift, vuelve a la suya', async () => {
    renderPage([backend, data, mobile]);
    await userEvent.click(menuOf('Datos'));
    await userEvent.tab();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Mobile' })).toHaveFocus();

    await userEvent.click(menuOf('Datos'));
    await userEvent.tab({ shift: true });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Datos' })).toHaveFocus();
  });
});
