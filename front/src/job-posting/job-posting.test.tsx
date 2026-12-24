import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { JobPosting } from '@/api/client';
import { ApiError, type Problem } from '@/api/problem';
import { failure, type FormAction } from '@/api/result';
import { CreateJobPostingForm } from './create-job-posting-form';
import { DeleteJobPosting } from './delete-job-posting';
import { EditJobPostingForm } from './edit-job-posting-form';
import { JobPostingList } from './job-posting-list';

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

describe('Editar una oferta', () => {
  it('parte de los datos guardados, permite corregir el idioma y confirma al guardar', async () => {
    const { action, sent } = recordingAction(jobPosting);
    render(<EditJobPostingForm jobPosting={jobPosting} action={action} />);
    expect(screen.getByLabelText('Empresa')).toHaveValue('Nubix Pagos');
    expect(screen.queryByRole('option', { name: 'Detectar del texto' })).not.toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText('Idioma'), 'Inglés');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    expect(await screen.findByText('Cambios guardados.')).toHaveRole('status');
    expect(sent[0]).toEqual({
      company: 'Nubix Pagos',
      role: 'Backend junior',
      location: 'Córdoba, Argentina',
      publishedOn: '2026-12-01',
      language: 'en',
    });

    await userEvent.type(screen.getByLabelText('Puesto'), ' o semi senior');
    expect(screen.queryByText('Cambios guardados.')).not.toBeInTheDocument();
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
