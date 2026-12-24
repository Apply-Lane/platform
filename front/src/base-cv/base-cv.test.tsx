import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import type { BaseCv, BaseCvSummary } from '@/api/client';
import { ApiError } from '@/api/problem';
import { failure, type FormAction } from '@/api/result';
import { CvSessionsProvider } from '@/cv-editor/cv-sessions';
import { BaseCvList, type BaseCvActions } from './base-cv-list';
import { CreateBaseCvForm } from './create-base-cv-form';

const baseCv: BaseCvSummary = {
  id: '00000000-0000-4000-8000-0000000000b1',
  name: 'Backend',
  language: 'es',
  updatedAt: '2026-12-20T15:00:00.000Z',
};

afterEach(cleanup);

const renderList = (baseCvs: BaseCvSummary[]) =>
  render(
    <CvSessionsProvider>
      <BaseCvList baseCvs={baseCvs} actions={{} as BaseCvActions} empty={null} />
    </CvSessionsProvider>,
  );

describe('Lista de CVs base', () => {
  it('muestra nombre, idioma y última edición, y cada uno lleva a su CV', () => {
    renderList([baseCv, { ...baseCv, id: 'b2', name: 'Data', language: 'en' }]);

    const [first, second] = screen.getAllByRole('listitem');
    expect(within(first!).getByRole('link', { name: 'Backend' })).toHaveAttribute('href', `/base-cvs/${baseCv.id}`);
    expect(first).toHaveTextContent('Español · Editado el 20 dic 2026');
    expect(second).toHaveTextContent('Inglés');
  });
});

describe('Nuevo CV base', () => {
  it('manda el nombre y el idioma', async () => {
    const sent: Record<string, FormDataEntryValue>[] = [];
    const action: FormAction<BaseCv> = async (form) => {
      sent.push(Object.fromEntries(form));
      return { ok: true, data: { ...baseCv, revision: 1 } as BaseCv };
    };
    render(<CreateBaseCvForm action={action} />);

    await userEvent.type(screen.getByLabelText('Nombre'), 'Backend');
    await userEvent.selectOptions(screen.getByLabelText('Idioma del CV'), 'Inglés');
    await userEvent.click(screen.getByRole('button', { name: 'Crear CV base' }));

    await waitFor(() => expect(sent).toEqual([{ name: 'Backend', language: 'en' }]));
  });

  it('si no se puede guardar, lo dice y no pierde el nombre ni el idioma', async () => {
    render(<CreateBaseCvForm action={async () => failure(new ApiError(503, null))} />);

    await userEvent.type(screen.getByLabelText('Nombre'), 'Backend');
    await userEvent.selectOptions(screen.getByLabelText('Idioma del CV'), 'Inglés');
    await userEvent.click(screen.getByRole('button', { name: 'Crear CV base' }));

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByLabelText('Nombre')).toHaveValue('Backend');
    expect(screen.getByLabelText('Idioma del CV')).toHaveValue('en');
  });

  it('si se pierde la respuesta, dice que puede haberse creado: reintentar a ciegas lo duplica', async () => {
    const action = async () => {
      throw new TypeError('Failed to fetch');
    };
    render(<CreateBaseCvForm action={action} />);

    await userEvent.type(screen.getByLabelText('Nombre'), 'Backend');
    await userEvent.click(screen.getByRole('button', { name: 'Crear CV base' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No tuvimos respuesta de Apply Lane. Puede que el CV base se haya creado igual: fijate en CVs base antes de volver a intentar.',
    );
  });

  it('mientras se crea, el botón no pierde el foco', async () => {
    let finish = () => {};
    const action: FormAction<BaseCv> = () =>
      new Promise((resolve) => {
        finish = () => resolve(failure(new ApiError(503, null)));
      });
    render(<CreateBaseCvForm action={action} />);

    await userEvent.click(screen.getByRole('button', { name: 'Crear CV base' }));

    const button = screen.getByRole('button', { name: 'Creando CV base' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toBeEnabled();
    // Una acción sin terminar retiene las transiciones de los tests que siguen.
    await act(async () => finish());
  });
});
