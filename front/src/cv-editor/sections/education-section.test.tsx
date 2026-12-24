import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { CvContent } from '@/api/client';
import { mockEditorPage, openEditor } from '../test-editor';

vi.mock('next/navigation', async (original) => ({
  ...(await original<object>()),
  useRouter: () => ({ push: vi.fn(), prefetch: vi.fn() }),
}));
mockEditorPage();

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const uuid = expect.stringMatching(/^[0-9a-f-]{36}$/);

type Education = CvContent['education'][number];

const studies = (degree: string, change: Partial<Education> = {}): Education => ({
  id: `education-${degree}`,
  degree,
  institution: 'Universidad Ejemplo',
  dates: { start: '2016', end: '2021', current: false },
  bullets: [],
  ...change,
});
const item = (number: number) => within(screen.getByRole('listitem', { name: `Estudio ${number}` }));
const degrees = () => screen.getAllByLabelText<HTMLInputElement>('Título o carrera').map(({ value }) => value);

describe('Educación', () => {
  it('carga un estudio con su área, sus fechas y sus bullets', async () => {
    const { saved } = openEditor();

    await userEvent.click(button('Agregar estudio'));
    expect(screen.getByLabelText('Título o carrera')).toHaveFocus();
    await userEvent.keyboard('Ingeniería Informática');
    await userEvent.type(screen.getByLabelText('Institución'), 'Universidad Ejemplo');
    await userEvent.type(screen.getByLabelText('Área'), 'Sistemas distribuidos');
    await userEvent.type(screen.getByLabelText('Año de inicio'), '2022');
    await userEvent.click(screen.getByRole('checkbox', { name: 'En curso' }));
    await userEvent.click(button(/^Agregar bullet/));
    await userEvent.keyboard('Promedio 8,2.');

    expect((await saved()).education).toEqual([
      {
        id: uuid,
        degree: 'Ingeniería Informática',
        institution: 'Universidad Ejemplo',
        area: 'Sistemas distribuidos',
        dates: { start: '2022', end: null, current: true },
        bullets: [{ id: uuid, text: 'Promedio 8,2.' }],
      },
    ]);
  });

  it('el nuevo va primero, y se reordena con el teclado sin cambiar de id', async () => {
    const all = [studies('A'), studies('B')];
    const { saved } = openEditor({ education: all });

    button('Subir estudio 2').focus();
    await userEvent.keyboard('{Enter}');
    expect((await saved()).education).toEqual([all[1], all[0]]);

    await userEvent.click(button('Agregar estudio'));
    expect(degrees()).toEqual(['', 'B', 'A']);
  });

  it('borrar uno con bullets pide confirmación', async () => {
    const bullets = [{ id: 'bullet-1', text: 'Promedio 8,2.' }];
    openEditor({ education: [studies('A', { bullets }), studies('B')] });

    await userEvent.click(button('Borrar estudio 1'));
    const dialog = screen.getByRole('dialog', { name: '¿Borrar «A» en Universidad Ejemplo?' });
    expect(dialog).toHaveAccessibleDescription(
      'Se borra también su bullet. Podés volver atrás con «Deshacer» hasta que salgas del CV.',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Borrar estudio' }));
    expect(degrees()).toEqual(['B']);

    await userEvent.click(button('Borrar estudio 1'));
    expect(button('Agregar estudio')).toHaveFocus();
  });

  it('marca lo que falta y un fin anterior al inicio', () => {
    const warnings = [
      { field: 'content.education.0.degree', code: 'required' as const, detail: '' },
      { field: 'content.education.0.institution', code: 'required' as const, detail: '' },
      { field: 'content.education.1.dates', code: 'invalid' as const, detail: '' },
    ];
    openEditor({ education: [studies('', { institution: '' }), studies('B')] }, { warnings });

    expect(item(1).getByLabelText('Título o carrera')).toHaveAccessibleDescription('Falta el título o la carrera.');
    expect(item(1).getByLabelText('Institución')).toHaveAccessibleDescription('Falta la institución.');
    expect(item(2).getByLabelText('Año de fin')).toHaveAccessibleDescription('Es anterior a la fecha de inicio.');
  });
});
