import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Link from 'next/link';
import { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Analysis, JobPosting, JobPostingChange } from '@/api/client';
import { ApiError, type Problem } from '@/api/problem';
import { failure, type ActionResult, type FormAction } from '@/api/result';
import { CvSessionsProvider } from '@/cv-editor/cv-sessions';
import { CreateJobPostingForm } from './create-job-posting-form';
import { DeleteJobPosting } from './delete-job-posting';
import { EditJobPostingForm, type JobPostingDraft } from './edit-job-posting-form';
import { JobPostingDetail } from './job-posting-detail';
import { JobPostingList } from './job-posting-list';

const router = { push: vi.fn(), prefetch: vi.fn() };
vi.mock('next/navigation', async (original) => ({ ...(await original<object>()), useRouter: () => router }));

const jobPosting: JobPosting = {
  id: '00000000-0000-4000-8000-0000000000a1',
  company: 'Nubix Pagos',
  role: 'Backend junior',
  location: 'Córdoba, Argentina',
  text: 'Buscamos una persona para el equipo de pagos.',
  publishedOn: '2026-12-01',
  language: 'es',
  createdAt: '2026-12-20T15:00:00.000Z',
};

const tooLong: Problem = {
  status: 400,
  code: 'validation_failed',
  title: 'Datos inválidos',
  detail: 'Hay campos con problemas: «text».',
  errors: [{ field: 'text', code: 'too_long', detail: 'El valor supera el largo máximo.' }],
};

function recordingAction<T>(data: T) {
  const sent: Record<string, FormDataEntryValue>[] = [];
  const action: FormAction<T> = async (form) => {
    sent.push(Object.fromEntries(form));
    return { ok: true, data };
  };
  return { action, sent };
}

beforeEach(() => {
  router.push.mockReset();
  // jsdom no implementa los diálogos modales.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
});
afterEach(cleanup);

describe('Lista de ofertas', () => {
  it('muestra puesto, empresa y las dos fechas, y cada puesto lleva a su oferta', () => {
    render(<JobPostingList jobPostings={[jobPosting]} analyses={[]} />);

    const row = screen.getAllByRole('row')[1]!;
    expect(within(row).getByRole('link', { name: 'Backend junior' })).toHaveAttribute(
      'href',
      `/job-postings/${jobPosting.id}`,
    );
    expect(row).toHaveTextContent('Nubix Pagos');
    expect(row).toHaveTextContent('1 dic 2026');
    expect(row).toHaveTextContent('20 dic 2026');
  });

  it('dice «Sin fecha» cuando no se conoce la de publicación', () => {
    render(<JobPostingList jobPostings={[{ ...jobPosting, publishedOn: null }]} analyses={[]} />);

    expect(screen.getByText('Sin fecha')).toBeInTheDocument();
  });
});

describe('Análisis en la lista de ofertas', () => {
  const analysis = {
    id: '00000000-0000-4000-8000-0000000000d1',
    jobPostingId: jobPosting.id,
    cvId: '00000000-0000-4000-8000-0000000000b1',
    cvName: 'Backend',
    analyzedOn: '2026-12-24',
    createdAt: '2026-12-24T13:05:00.000Z',
  };

  it('una oferta sin análisis lleva a pedirlo, y una analizada lleva a verlo', () => {
    const other = { ...jobPosting, id: '00000000-0000-4000-8000-0000000000a2', role: 'Frontend junior' };
    render(<JobPostingList jobPostings={[jobPosting, other]} analyses={[analysis]} />);

    // En una pantalla cada link está una vez: jsdom no aplica los anchos.
    for (const link of screen.getAllByRole('link', { name: 'Ver análisis de Backend junior' })) {
      expect(link).toHaveAttribute('href', `/job-postings/${jobPosting.id}/analyses/${analysis.id}`);
    }
    for (const link of screen.getAllByRole('link', { name: 'Analizar Frontend junior' })) {
      expect(link).toHaveAttribute('href', `/job-postings/${other.id}`);
    }
  });

  it('si los análisis no se pudieron leer, no dice que la oferta no tiene', () => {
    render(<JobPostingList jobPostings={[jobPosting]} analyses={null} />);

    expect(screen.queryByRole('link', { name: /[Aa]nali/ })).not.toBeInTheDocument();
  });
});

describe('Nueva oferta', () => {
  it('manda los datos y el texto, y deja el idioma para que se detecte', async () => {
    const { action, sent } = recordingAction(jobPosting);
    render(<CreateJobPostingForm action={action} provider={null} />);

    await userEvent.type(screen.getByLabelText('Empresa'), 'Nubix Pagos');
    await userEvent.type(screen.getByLabelText('Puesto'), 'Backend junior');
    await userEvent.click(screen.getByLabelText('Texto de la oferta'));
    await userEvent.paste('Buscamos una persona.');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar oferta' }));

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toEqual({
      company: 'Nubix Pagos',
      role: 'Backend junior',
      location: '',
      publishedOn: '',
      language: '',
      text: 'Buscamos una persona.',
    });
  });

  it('un texto demasiado largo se avisa en su campo, junto al máximo, y no se pierde', async () => {
    render(<CreateJobPostingForm action={async () => failure(new ApiError(400, tooLong))} provider={null} />);
    const text = screen.getByLabelText('Texto de la oferta');

    await userEvent.click(text);
    await userEvent.paste('Una oferta larguísima');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar oferta' }));

    await waitFor(() => expect(text).toBeInvalid());
    expect(text).toHaveAccessibleDescription(/Hasta 50\.000 caracteres.*Es demasiado largo\. Acortalo/);
    expect(text).toHaveValue('Una oferta larguísima');
  });
});

/** Un back con una sola oferta: aplica cada cambio sobre lo que tiene. */
function storedJobPosting(stored: JobPosting = jobPosting) {
  const sent: JobPostingChange[] = [];
  const update = async (change: JobPostingChange): Promise<ActionResult<JobPosting>> => {
    sent.push(change);
    stored = { ...stored, ...change };
    return { ok: true, data: stored };
  };
  return { sent, update };
}

const save = () => userEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

describe('El envío de una oferta', () => {
  it('si se pierde la respuesta al cargarla, dice que puede haberse guardado y no pierde lo escrito', async () => {
    const lost = async () => failure(new TypeError('fetch failed'));
    render(<CreateJobPostingForm action={lost} provider={null} />);

    await userEvent.type(screen.getByLabelText('Empresa'), 'Nubix Pagos');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar oferta' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No tuvimos respuesta de Apply Lane. Puede que la oferta se haya guardado igual: fijate en Ofertas antes de volver a intentar.',
    );
    expect(screen.getByLabelText('Empresa')).toHaveValue('Nubix Pagos');
  });

  it.each([
    [
      'cargarla',
      (action: () => Promise<ActionResult<JobPosting>>) => <CreateJobPostingForm action={action} provider={null} />,
      'Guardar oferta',
      'Guardando oferta',
    ],
    [
      'editarla',
      (action: () => Promise<ActionResult<JobPosting>>) => (
        <EditJobPostingForm jobPosting={jobPosting} action={action} />
      ),
      'Guardar cambios',
      'Guardando cambios',
    ],
  ])('al %s, el botón no pierde el foco mientras se guarda', async (_, form, name, pending) => {
    let finish = () => {};
    render(
      form(
        () =>
          new Promise((resolve) => {
            finish = () => resolve({ ok: true, data: jobPosting });
          }),
      ),
    );

    await userEvent.click(screen.getByRole('button', { name }));

    const button = screen.getByRole('button', { name: pending });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toBeEnabled();
    // Una acción sin terminar retiene las transiciones de los tests que siguen.
    await act(async () => finish());
  });
});

describe('Editar una oferta', () => {
  it('parte de los datos guardados, permite corregir el idioma y confirma al guardar', async () => {
    const { sent, update } = storedJobPosting();
    render(<EditJobPostingForm jobPosting={jobPosting} action={update} />);
    expect(screen.getByLabelText('Empresa')).toHaveValue('Nubix Pagos');
    expect(screen.queryByRole('option', { name: 'Detectar del texto' })).not.toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText('Idioma'), 'Inglés');
    await save();

    expect(await screen.findByText('Cambios guardados.')).toHaveRole('status');
    expect(sent).toEqual([{ language: 'en' }]);

    await userEvent.type(screen.getByLabelText('Puesto'), ' o semi senior');
    expect(screen.queryByText('Cambios guardados.')).not.toBeInTheDocument();
  });

  it('vaciar el lugar o la fecha los borra', async () => {
    const { sent, update } = storedJobPosting();
    render(<EditJobPostingForm jobPosting={jobPosting} action={update} />);

    await userEvent.clear(screen.getByLabelText(/^Lugar/));
    await userEvent.clear(screen.getByLabelText(/^Publicada el/));
    await save();

    expect(sent).toEqual([{ location: null, publishedOn: null }]);
  });

  it('con la oferta corregida en otra pestaña, guarda lo suyo, muestra lo de la otra y no lo pisa después', async () => {
    const { sent, update } = storedJobPosting({ ...jobPosting, company: 'Nubix' });
    render(<EditJobPostingForm jobPosting={jobPosting} action={update} />);

    await userEvent.type(screen.getByLabelText('Puesto'), ' o semi senior');
    await save();
    await screen.findByText('Cambios guardados.');
    expect(screen.getByLabelText('Empresa')).toHaveValue('Nubix');

    await userEvent.selectOptions(screen.getByLabelText('Idioma'), 'Inglés');
    await save();
    expect(sent).toEqual([{ role: 'Backend junior o semi senior' }, { language: 'en' }]);
  });

  it('lo escrito mientras se guarda queda sin guardar: no lo da por guardado ni lo pierde', async () => {
    const { sent, update } = storedJobPosting();
    let answer = () => {};
    render(
      <EditJobPostingForm
        jobPosting={jobPosting}
        action={async (change) => {
          await new Promise<void>((resolve) => {
            answer = resolve;
          });
          return update(change);
        }}
      />,
    );
    const role = screen.getByLabelText('Puesto');
    await userEvent.type(role, ' o semi');
    await save();
    await userEvent.type(role, ' senior');

    await act(async () => answer());

    await screen.findByRole('button', { name: 'Guardar cambios' });
    expect(screen.queryByText('Cambios guardados.')).not.toBeInTheDocument();
    expect(role).toHaveValue('Backend junior o semi senior');
    await save();
    await act(async () => answer());
    expect(await screen.findByText('Cambios guardados.')).toBeInTheDocument();
    expect(sent).toEqual([{ role: 'Backend junior o semi' }, { role: 'Backend junior o semi senior' }]);
  });
});

describe('Analizar con cambios de la oferta sin guardar', () => {
  const baseCv = { id: 'b1', name: 'Backend', language: 'es' as const, updatedAt: '2026-12-20T15:00:00.000Z' };
  const analyze = () => userEvent.click(screen.getByRole('button', { name: 'Analizar oferta' }));

  it('no analiza y dice que hay que guardarlos; guardados o deshechos, analiza', async () => {
    const action = vi.fn<FormAction<Analysis>>(async () => ({ ok: true, data: {} as Analysis }));
    render(
      <JobPostingDetail
        jobPosting={jobPosting}
        baseCvs={{ ok: true, data: [baseCv] }}
        analyses={{ ok: true, data: [] }}
        analyzeAction={action}
        updateAction={storedJobPosting().update}
      />,
      { wrapper: CvSessionsProvider },
    );

    await userEvent.type(screen.getByLabelText('Puesto'), 's');
    await analyze();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Guardá los cambios de la oferta antes de analizar: el análisis usa los datos guardados.',
    );
    expect(action).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText('Puesto'), '{Backspace}');
    await analyze();
    await waitFor(() => expect(action).toHaveBeenCalledOnce());

    await userEvent.selectOptions(screen.getByLabelText('Idioma'), 'Inglés');
    await analyze();
    expect(await screen.findByRole('alert')).toHaveTextContent('Guardá los cambios de la oferta antes de analizar');
    await save();
    await screen.findByText('Cambios guardados.');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await analyze();
    await waitFor(() => expect(action).toHaveBeenCalledTimes(2));
  });
});

describe('Si la página trae datos más nuevos de la oferta', () => {
  const newer = { ...jobPosting, company: 'Otra SA', language: 'en' as const };

  it('los muestra, conserva lo que se escribió y no cuenta lo ajeno como cambio', async () => {
    const { sent, update } = storedJobPosting(newer);
    const draft = createRef<JobPostingDraft>();
    const form = (current: JobPosting) => <EditJobPostingForm ref={draft} jobPosting={current} action={update} />;
    const { rerender } = render(form(jobPosting));
    // Un campo que se tocó y quedó como estaba tampoco cuenta.
    await userEvent.type(screen.getByLabelText('Empresa'), 's{Backspace}');

    rerender(form(newer));
    expect(screen.getByLabelText('Empresa')).toHaveValue('Otra SA');
    expect(screen.getByLabelText('Idioma')).toHaveValue('en');
    expect(draft.current!.unsaved()).toBe(false);

    await userEvent.type(screen.getByLabelText('Puesto'), 's');
    rerender(form({ ...newer, role: 'Frontend', location: 'Rosario' }));
    expect(screen.getByLabelText('Puesto')).toHaveValue('Backend juniors');
    expect(screen.getByLabelText(/^Lugar/)).toHaveValue('Rosario');
    expect(draft.current!.unsaved()).toBe(true);
    await save();
    await waitFor(() => expect(sent).toEqual([{ role: 'Backend juniors' }]));
  });

  it('no pisa una fecha a medio escribir ni borra, al guardar, la que llegó', async () => {
    const undated = { ...jobPosting, publishedOn: null };
    const { sent, update } = storedJobPosting(jobPosting);
    const form = (current: JobPosting) => <EditJobPostingForm jobPosting={current} action={update} />;
    const { rerender } = render(form(undated));
    const publishedOn = screen.getByLabelText<HTMLInputElement>(/^Publicada el/);
    // Ya tocada, como una a medio escribir: si no, la escribe React.
    fireEvent.change(publishedOn, { target: { value: '2026-11-01' } });
    fireEvent.change(publishedOn, { target: { value: '' } });
    // jsdom no tiene fechas a medias: en Chrome, `value` es '' y escribirlo borra lo que se ve.
    const written = vi.fn();
    Object.defineProperty(publishedOn, 'validity', { value: { badInput: true } });
    Object.defineProperty(publishedOn, 'value', { get: () => '', set: written });

    rerender(form(jobPosting));
    await userEvent.type(screen.getByLabelText('Puesto'), 's');
    await save();

    await screen.findByText('Cambios guardados.');
    expect(sent).toEqual([{ role: 'Backend juniors' }]);
    expect(written).not.toHaveBeenCalled();
  });
});

describe('Salir con cambios sin guardar', () => {
  const link = <Link href="/base-cvs">CVs base</Link>;
  const follow = () => fireEvent.click(screen.getByRole('link', { name: 'CVs base' }));
  /** `true` si el navegador pregunta antes de cerrar o recargar. */
  const closeTab = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));

  it.each([
    [
      'una oferta nueva',
      <CreateJobPostingForm key="new" action={async () => new Promise(() => {})} provider={null} />,
      'Empresa',
    ],
    ['una oferta guardada', <EditJobPostingForm key="edit" jobPosting={jobPosting} action={vi.fn()} />, 'Puesto'],
  ])('en %s pregunta, y se puede seguir editando o salir igual', async (_, form, label) => {
    render(
      <>
        {link}
        {form}
      </>,
    );
    expect(closeTab()).toBe(false);
    const field = screen.getByLabelText(label);
    await userEvent.type(field, 'X');
    const { value } = field as HTMLInputElement;
    expect(closeTab()).toBe(true);

    expect(follow()).toBe(false);
    const dialog = screen.getByRole('dialog', { name: 'Hay cambios sin guardar' });
    expect(dialog).toHaveAccessibleDescription('Si salís ahora, se pierde lo que escribiste en esta oferta.');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Seguir editando' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(field).toHaveValue(value);
    expect(router.push).not.toHaveBeenCalled();

    follow();
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Salir sin guardar' }));
    expect(router.push).toHaveBeenCalledWith('/base-cvs');
    expect(closeTab()).toBe(false);
  });

  describe('mientras se guarda', () => {
    beforeEach(() => void vi.useFakeTimers({ shouldAdvanceTime: true }));
    afterEach(() => void vi.useRealTimers());

    async function leaveWhileSaving() {
      let answer: (result: ActionResult<JobPosting>) => void = () => {};
      const action = () => new Promise<ActionResult<JobPosting>>((resolve) => (answer = resolve));
      render(
        <>
          {link}
          <EditJobPostingForm jobPosting={jobPosting} action={action} />
        </>,
      );
      await userEvent.type(screen.getByLabelText('Puesto'), 's');
      await save();
      expect(follow()).toBe(false);
      return (result: ActionResult<JobPosting>) => act(async () => answer(result));
    }
    const saved = { ok: true as const, data: { ...jobPosting, role: 'Backend juniors' } };

    it('espera, y si se guardó sale sin preguntar', async () => {
      const answer = await leaveWhileSaving();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(router.push).not.toHaveBeenCalled();

      await answer(saved);

      await waitFor(() => expect(router.push).toHaveBeenCalledWith('/base-cvs'));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('si tarda, pregunta; y si al final se guardó, cierra el aviso y sale', async () => {
      const answer = await leaveWhileSaving();
      await act(() => vi.advanceTimersByTimeAsync(600));
      expect(screen.getByRole('dialog', { name: 'Hay cambios sin guardar' })).toBeInTheDocument();

      await answer(saved);

      await waitFor(() => expect(router.push).toHaveBeenCalledWith('/base-cvs'));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('si no contesta y se elige salir, carga la otra página: la navegación de Next espera al guardado', async () => {
      const assign = vi.fn();
      vi.stubGlobal('location', { ...window.location, origin: window.location.origin, assign });
      const answer = await leaveWhileSaving();
      await act(() => vi.advanceTimersByTimeAsync(600));

      await userEvent.click(screen.getByRole('button', { name: 'Salir sin guardar' }));

      expect(assign).toHaveBeenCalledWith('/base-cvs');
      expect(router.push).not.toHaveBeenCalled();
      expect(closeTab()).toBe(false);
      vi.unstubAllGlobals();
      await answer(saved);
    });

    it('si se eligió seguir editando, no sale al terminar', async () => {
      const answer = await leaveWhileSaving();
      await act(() => vi.advanceTimersByTimeAsync(600));
      await userEvent.click(screen.getByRole('button', { name: 'Seguir editando' }));

      await answer(saved);

      expect(await screen.findByText('Cambios guardados.')).toBeInTheDocument();
      expect(router.push).not.toHaveBeenCalled();
    });

    it('si no se pudo guardar, pregunta', async () => {
      const answer = await leaveWhileSaving();

      await answer(failure(new TypeError('sin conexión')));

      expect(await screen.findByRole('dialog', { name: 'Hay cambios sin guardar' })).toBeInTheDocument();
      expect(router.push).not.toHaveBeenCalled();
    });
  });

  it('con los cambios guardados o deshechos no pregunta', async () => {
    render(<EditJobPostingForm jobPosting={jobPosting} action={storedJobPosting().update} />);
    await userEvent.type(screen.getByLabelText('Puesto'), 's');
    await userEvent.type(screen.getByLabelText('Puesto'), '{Backspace}');
    expect(closeTab()).toBe(false);

    await userEvent.type(screen.getByLabelText('Puesto'), ' o semi senior');
    await save();
    await screen.findByText('Cambios guardados.');
    expect(closeTab()).toBe(false);
  });
});

describe('Borrar una oferta', () => {
  it('pide confirmación nombrándola, y cancelar no borra', async () => {
    const action = vi.fn<FormAction<unknown>>(async () => ({ ok: true, data: undefined }));
    render(<DeleteJobPosting jobPosting={jobPosting} action={action} />);

    await userEvent.click(screen.getByRole('button', { name: 'Borrar oferta' }));
    const dialog = screen.getByRole('dialog', { name: '¿Borrar «Backend junior» de Nubix Pagos?' });
    expect(dialog).toHaveAccessibleDescription(
      'Se borran los datos y el texto de la oferta, y sus análisis. No se puede deshacer.',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(action).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Borrar oferta' }));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Borrar oferta' }));
    await waitFor(() => expect(action).toHaveBeenCalledOnce());
  });

  it('si nadie contesta, vence y se puede salir', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      render(<DeleteJobPosting jobPosting={jobPosting} action={() => new Promise(() => {})} />);
      await userEvent.click(screen.getByRole('button', { name: 'Borrar oferta' }));
      const dialog = screen.getByRole('dialog');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Borrar oferta' }));

      await act(() => vi.advanceTimersByTimeAsync(30_000));

      expect(within(dialog).getByRole('alert')).toHaveTextContent('Apply Lane tardó demasiado en responder.');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});
