import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { CvContent } from '@/api/client';
import { mockEditorPage, openEditor, renderInEditor } from '../test-editor';
import { CertificationsSection } from './certifications-section';

vi.mock('next/navigation', async (original) => ({
  ...(await original<object>()),
  useRouter: () => ({ push: vi.fn(), prefetch: vi.fn() }),
}));
mockEditorPage();

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const uuid = expect.stringMatching(/^[0-9a-f-]{36}$/);

type Certification = CvContent['certifications'][number];

const ckad: Certification = { id: 'certification-1', name: 'CKAD', issuer: 'Fundación Ejemplo', date: '2023-11' };

describe('Certificaciones', () => {
  it('carga una certificación con quién la emite, su fecha y su link', async () => {
    const { saved } = openEditor();

    await userEvent.click(button('Agregar certificación'));
    expect(screen.getByLabelText('Nombre de la certificación')).toHaveFocus();
    await userEvent.keyboard('CKAD');
    await userEvent.type(screen.getByLabelText('Emitida por'), 'Fundación Ejemplo');
    await userEvent.selectOptions(screen.getByLabelText('Mes de emisión'), 'nov');
    await userEvent.type(screen.getByLabelText('Año de emisión'), '2023');
    await userEvent.type(screen.getByLabelText('Link'), 'example.com/ckad');

    expect((await saved()).certifications).toEqual([{ ...ckad, id: uuid, url: 'example.com/ckad' }]);
  });

  it('vaciar la fecha la saca del documento', async () => {
    const { saved } = openEditor({ certifications: [ckad] });

    await userEvent.selectOptions(screen.getByLabelText('Mes de emisión'), 'Sin mes');
    await userEvent.clear(screen.getByLabelText('Año de emisión'));

    expect((await saved()).certifications[0]).toEqual({ ...ckad, date: undefined });
  });

  it('dejar la fecha como estaba no cambia el documento', async () => {
    const { content } = renderInEditor(<CertificationsSection />, {
      certifications: [ckad, { id: 'certification-2', name: 'Otra' }],
    });
    const before = content();
    const [year, noYear] = screen.getAllByLabelText('Año de emisión');

    await userEvent.type(year!, '{Backspace}3');
    await userEvent.type(noYear!, '2{Backspace}');

    expect(year).toHaveValue('2023');
    expect(content()).toBe(before);
  });

  it('la nueva va primero, y se reordenan y se borran con el teclado', async () => {
    const other = { id: 'certification-2', name: 'Otra' };
    const { saved } = openEditor({ certifications: [ckad, other] });

    button('Subir certificación 2').focus();
    await userEvent.keyboard('{Enter}');
    expect((await saved()).certifications).toEqual([other, ckad]);
    button('Borrar certificación 1').focus();
    await userEvent.keyboard('{Enter}');
    expect((await saved()).certifications).toEqual([ckad]);

    await userEvent.click(button('Agregar certificación'));
    expect(within(screen.getByRole('listitem', { name: 'Certificación 2' })).getByLabelText('Emitida por')).toHaveValue(
      'Fundación Ejemplo',
    );
  });

  it('marca el nombre que falta, un año imposible y un link que no es válido', () => {
    const warnings = (['name', 'date', 'url'] as const).map((field) => ({
      field: `content.certifications.0.${field}`,
      code: field === 'name' ? ('required' as const) : ('invalid' as const),
      detail: '',
    }));
    openEditor(
      { certifications: [{ id: 'certification-1', name: '', date: '9999', url: 'credencial' }] },
      { warnings },
    );

    expect(screen.getByLabelText('Nombre de la certificación')).toHaveAccessibleDescription(
      'Falta el nombre de la certificación.',
    );
    expect(screen.getByLabelText('Año de emisión')).toHaveAccessibleDescription(
      'El año está fuera de rango. Revisalo.',
    );
    expect(screen.getByLabelText('Link')).toHaveAccessibleDescription(/No parece un link/);
  });
});
