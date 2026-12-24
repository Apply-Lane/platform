import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { redirect } from 'next/navigation';
import { Component, startTransition, Suspense, use, useState, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, type Problem } from '@/api/problem';
import { failure, type ActionResult, type FormAction } from '@/api/result';
import { MAX_UPLOAD_BYTES } from '@/files/upload';
import { Button } from '@/ui/button';
import { InlineError } from '@/ui/inline-error';
import { useActionForm, useDialogForm } from './use-action-form';

afterEach(cleanup);

interface BaseCv {
  id: string;
  name: string;
}

const created: BaseCv = { id: '00000000-0000-4000-8000-0000000000c1', name: 'CV backend' };

/** Referencia del patrón de `docs/guias/formularios-y-archivos.md`. */
function CreateBaseCvForm({ action, onCreated }: { action: FormAction<BaseCv>; onCreated?: (cv: BaseCv) => void }) {
  const form = useActionForm(action, { onSuccess: onCreated });

  return (
    <form onSubmit={form.onSubmit} noValidate>
      <label htmlFor="name">Nombre del CV base</label>
      <input id="name" {...form.field('name')} />
      <InlineError {...form.fieldError('name')} />
      <InlineError>{form.error?.message}</InlineError>
      <Button type="submit" aria-disabled={form.pending}>
        Crear CV base
      </Button>
    </form>
  );
}

function pendingAction<T>() {
  let resolve: (result: ActionResult<T>) => void = () => {};
  const action = vi.fn<FormAction<T>>(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  return { action, resolve: (result: ActionResult<T>) => resolve(result) };
}

async function fillAndSubmit(name: string) {
  await userEvent.type(screen.getByLabelText('Nombre del CV base'), name);
  await userEvent.click(screen.getByRole('button', { name: 'Crear CV base' }));
}

describe('Formulario con acción', () => {
  it('envío correcto: manda lo tipeado a la acción y entrega los datos que devolvió', async () => {
    const sent: (FormDataEntryValue | null)[] = [];
    const onCreated = vi.fn();
    render(
      <CreateBaseCvForm
        action={async (form) => {
          sent.push(form.get('name'));
          return { ok: true, data: created };
        }}
        onCreated={onCreated}
      />,
    );

    await fillAndSubmit('CV backend');

    await waitFor(() => expect(onCreated).toHaveBeenCalledWith(created));
    expect(sent).toEqual(['CV backend']);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('mientras se envía, el botón queda deshabilitado y un doble clic manda una sola vez', async () => {
    const { action, resolve } = pendingAction<BaseCv>();
    render(<CreateBaseCvForm action={action} />);
    const submit = screen.getByRole('button', { name: 'Crear CV base' });

    await userEvent.type(screen.getByLabelText('Nombre del CV base'), 'CV backend');
    await userEvent.dblClick(submit);

    expect(submit).toHaveAttribute('aria-disabled', 'true');
    resolve({ ok: true, data: created });
    await waitFor(() => expect(submit).toHaveAttribute('aria-disabled', 'false'));
    expect(action).toHaveBeenCalledOnce();
  });

  it('dos envíos antes de que la pantalla se actualice también mandan uno solo', async () => {
    const { action, resolve } = pendingAction<BaseCv>();
    render(<CreateBaseCvForm action={action} />);
    const form = screen.getByRole('button', { name: 'Crear CV base' }).closest('form')!;

    act(() => {
      form.requestSubmit();
      form.requestSubmit();
    });

    resolve({ ok: true, data: created });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Crear CV base' })).toHaveAttribute('aria-disabled', 'false'),
    );
    expect(action).toHaveBeenCalledOnce();
  });

  it('si el back falla, el error va inline y lo tipeado no se pierde', async () => {
    const problem: Problem = {
      status: 500,
      code: 'internal_error',
      title: 'Error inesperado',
      detail: 'Ocurrió un error inesperado.',
    };
    render(<CreateBaseCvForm action={async () => failure(new ApiError(500, problem))} />);

    await fillAndSubmit('CV para puestos de backend senior en fintech');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Algo falló en Apply Lane. Probá de nuevo en unos segundos.',
    );
    expect(screen.getByLabelText('Nombre del CV base')).toHaveValue('CV para puestos de backend senior en fintech');
    expect(screen.getByRole('button', { name: 'Crear CV base' })).toBeEnabled();
  });

  it('un error por campo va en su campo, y el general dice que hay campos para revisar', async () => {
    const problem: Problem = {
      status: 400,
      code: 'validation_failed',
      title: 'Datos inválidos',
      detail: 'Hay campos con problemas: «name».',
      errors: [{ field: 'name', code: 'too_long', detail: 'El valor supera el largo máximo.' }],
    };
    render(<CreateBaseCvForm action={async () => failure(new ApiError(400, problem))} />);
    const name = screen.getByLabelText('Nombre del CV base');

    await fillAndSubmit('Un nombre larguísimo');

    await waitFor(() => expect(name).toBeInvalid());
    expect(name).toHaveAccessibleDescription('Es demasiado largo. Acortalo y volvé a intentar.');
    expect(name).toHaveValue('Un nombre larguísimo');
    expect(screen.getByText('Hay datos para revisar. Corregí los campos marcados y volvé a intentar.')).toHaveRole(
      'alert',
    );
  });

  it('si no llega al servidor de Next, lo dice inline; al reintentar y salir bien, el error se va', async () => {
    let attempts = 0;
    render(
      <CreateBaseCvForm
        action={async () => {
          attempts += 1;
          if (attempts === 1) throw new TypeError('Failed to fetch');
          return { ok: true, data: created };
        }}
      />,
    );

    await fillAndSubmit('CV backend');
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar con Apply Lane.');

    await userEvent.click(screen.getByRole('button', { name: 'Crear CV base' }));

    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(attempts).toBe(2);
  });
});

describe('El foco cuando falla un envío', () => {
  const problem: Problem = {
    status: 400,
    code: 'validation_failed',
    title: 'Datos inválidos',
    detail: 'Hay campos con problemas.',
    errors: [
      { field: 'language', code: 'required', detail: 'Falta.' },
      { field: 'name', code: 'required', detail: 'Falta.' },
    ],
  };

  function TwoFieldsForm({ action }: { action: FormAction<BaseCv> }) {
    const form = useActionForm(action);
    return (
      <form onSubmit={form.onSubmit} noValidate>
        <input aria-label="Nota" />
        <input aria-label="Nombre" {...form.field('name')} />
        <input aria-label="Idioma" {...form.field('language')} />
        <InlineError>{form.error?.message}</InlineError>
        <Button type="submit" aria-disabled={form.pending}>
          Guardar
        </Button>
      </form>
    );
  }

  it('va al primer campo con error, en el orden de la pantalla', async () => {
    render(<TwoFieldsForm action={async () => failure(new ApiError(400, problem))} />);

    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    await waitFor(() => expect(screen.getByLabelText('Nombre')).toHaveFocus());
  });

  it('sin un campo para marcar, queda en el botón', async () => {
    render(<TwoFieldsForm action={async () => failure(new TypeError('Failed to fetch'))} />);
    const submit = screen.getByRole('button', { name: 'Guardar' });

    await userEvent.click(submit);

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(submit).toHaveFocus();
  });

  it('no se lo saca a quien ya siguió en otro campo', async () => {
    const { action, resolve } = pendingAction<BaseCv>();
    render(<TwoFieldsForm action={action} />);
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    await userEvent.type(screen.getByLabelText('Nota'), 'Sigo');

    await act(async () => resolve(failure(new ApiError(400, problem))));

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByLabelText('Nota')).toHaveFocus();
  });
});

/** Hace de Next: atrapa el `redirect()` de la acción y navega. */
class NextBoundary extends Component<{ children: ReactNode }, { navigating: boolean }> {
  state = { navigating: false };

  static getDerivedStateFromError() {
    return { navigating: true };
  }

  render() {
    return this.state.navigating ? <p>Navegando</p> : this.props.children;
  }
}

describe('Formulario con acción que redirige', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('el redirect() de la acción sigue a Next y no se muestra como error', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <NextBoundary>
        <CreateBaseCvForm action={async () => redirect('/base-cvs')} />
      </NextBoundary>,
    );

    await fillAndSubmit('CV backend');

    expect(await screen.findByText('Navegando')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

function ImportCvForm({ action }: { action: FormAction<{ id: string }> }) {
  const form = useActionForm(action);

  return (
    <form onSubmit={form.onSubmit} noValidate>
      <label htmlFor="file">CV en PDF o DOCX</label>
      <input id="file" type="file" {...form.field('file')} />
      <InlineError {...form.fieldError('file')} />
      <InlineError>{form.error?.message}</InlineError>
      <Button type="submit" aria-disabled={form.pending}>
        Importar
      </Button>
    </form>
  );
}

/** jsdom arma el `FormData` con un archivo vacío en lugar del elegido. */
class BrowserFormData extends FormData {
  constructor(form?: HTMLFormElement) {
    super(form);
    for (const input of form?.querySelectorAll<HTMLInputElement>('input[type="file"]') ?? []) {
      this.delete(input.name);
      for (const file of input.files ?? []) this.append(input.name, file);
    }
  }
}

describe('Formulario con un archivo', () => {
  beforeEach(() => {
    vi.stubGlobal('FormData', BrowserFormData);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('un archivo dentro del límite llega a la acción tal cual', async () => {
    const received: File[] = [];
    render(
      <ImportCvForm
        action={async (form) => {
          received.push(form.get('file') as File);
          return { ok: true, data: { id: 'i1' } };
        }}
      />,
    );
    const cv = new File(['%PDF-1.7 cv'], 'cv.pdf', { type: 'application/pdf' });

    await userEvent.upload(screen.getByLabelText('CV en PDF o DOCX'), cv);
    await userEvent.click(screen.getByRole('button', { name: 'Importar' }));

    await waitFor(() => expect(received).toHaveLength(1));
    expect(received[0]).toBe(cv);
  });

  it('un archivo más grande que el límite no se manda, y el campo dice cuál es el máximo', async () => {
    const action = vi.fn<FormAction<{ id: string }>>();
    render(<ImportCvForm action={action} />);
    const input = screen.getByLabelText('CV en PDF o DOCX');
    const huge = new File([new Uint8Array(MAX_UPLOAD_BYTES + 1)], 'escaneado.pdf', { type: 'application/pdf' });

    await userEvent.upload(input, huge);
    await userEvent.click(screen.getByRole('button', { name: 'Importar' }));

    await waitFor(() => expect(input).toBeInvalid());
    expect(input).toHaveAccessibleDescription('El archivo pesa más de 5 MB. Elegí uno más liviano.');
    expect(action).not.toHaveBeenCalled();
  });
});

describe('El formulario de un diálogo', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    HTMLDialogElement.prototype.close = function () {
      this.open = false;
      this.dispatchEvent(new Event('close'));
    };
  });
  afterEach(() => {
    vi.useRealTimers();
  });
  const expire = () => act(() => vi.advanceTimersByTimeAsync(30_000));

  function DeleteDialog({ action, onSuccess }: { action: FormAction<undefined>; onSuccess: () => void }) {
    const form = useDialogForm(action, { onSuccess });
    return (
      <dialog open>
        <form onSubmit={form.onSubmit}>
          <InlineError>{form.error?.message}</InlineError>
          <Button type="submit" aria-disabled={form.pending}>
            Borrar
          </Button>
          {form.expired && <p>Vencido</p>}
        </form>
      </dialog>
    );
  }
  const button = () => screen.getByRole('button', { name: 'Borrar' });

  it('si nadie contesta, vence: dice que puede haberse hecho y no deja mandarlo otra vez', async () => {
    const { action, resolve } = pendingAction<undefined>();
    const onSuccess = vi.fn();
    render(<DeleteDialog action={action} onSuccess={onSuccess} />);
    await userEvent.click(button());
    expect(button()).toHaveAttribute('aria-disabled', 'true');

    await expire();

    expect(screen.getByRole('alert')).toHaveTextContent('Apply Lane tardó demasiado en responder.');
    expect(screen.getByText('Vencido')).toBeInTheDocument();
    expect(button()).toBeEnabled();
    act(() => button().closest('form')!.requestSubmit());
    expect(action).toHaveBeenCalledOnce();

    await act(async () => resolve({ ok: true, data: undefined }));
    expect(onSuccess).not.toHaveBeenCalled();
    expect(screen.getByText('Vencido')).toBeInTheDocument();
  });

  it('si contesta a tiempo, no vence después', async () => {
    const onSuccess = vi.fn();
    render(<DeleteDialog action={async () => ({ ok: true, data: undefined })} onSuccess={onSuccess} />);
    await userEvent.click(button());

    await expire();

    expect(onSuccess).toHaveBeenCalledOnce();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  /** Como el router de Next después de `refresh()`: la pantalla nueva entra en la transición, y acá no llega nunca. */
  function renderWithStuckScreen(answer: () => Promise<ActionResult<undefined>>) {
    const onSuccess = vi.fn();
    function Page() {
      const [screenData, setScreenData] = useState<Promise<never>>();
      if (screenData) use(screenData);
      const action = () => {
        startTransition(() => setScreenData(new Promise<never>(() => {})));
        return answer();
      };
      return <DeleteDialog action={action} onSuccess={onSuccess} />;
    }
    render(
      <Suspense>
        <Page />
      </Suspense>,
    );
    return onSuccess;
  }

  it('si se hizo pero la pantalla nueva no llega, al vencer se cierra sin decir que tardó', async () => {
    const onSuccess = renderWithStuckScreen(async () => ({ ok: true, data: undefined }));
    const dialog = screen.getByRole<HTMLDialogElement>('dialog');
    await userEvent.click(button());
    await act(() => vi.advanceTimersByTimeAsync(20_000));
    expect(button()).toHaveAttribute('aria-disabled', 'true');

    await expire();

    expect(dialog.open).toBe(false);
    expect(onSuccess).toHaveBeenCalled();
    expect(dialog).not.toHaveTextContent('tardó demasiado');
  });

  it('si falló y la pantalla nueva no llega, al vencer dice por qué falló y se puede reintentar', async () => {
    renderWithStuckScreen(async () => failure(new TypeError('Failed to fetch')));
    await userEvent.click(button());

    await expire();

    expect(screen.getByRole('alert')).toHaveTextContent('No se pudo conectar con Apply Lane.');
    expect(screen.queryByText('Vencido')).not.toBeInTheDocument();
    expect(button()).toBeEnabled();
  });
});
