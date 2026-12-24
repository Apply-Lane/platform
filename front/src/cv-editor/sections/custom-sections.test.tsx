import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { CvContent } from '@/api/client';
import { reveal } from '../reveal';
import { mockEditorPage, openEditor } from '../test-editor';

vi.mock('next/navigation', async (original) => ({
  ...(await original<object>()),
  useRouter: () => ({ push: vi.fn(), prefetch: vi.fn() }),
}));
mockEditorPage();

type Section = CvContent['customSections'][number];

const button = (name: string) => screen.getByRole('button', { name });
const region = (name: string) => within(screen.getByRole('region', { name }));
const titles = () =>
  screen.queryAllByLabelText('Título de la sección').map((field) => (field as HTMLInputElement).value);
const uuid = expect.stringMatching(/^[0-9a-f-]{36}$/);
const MISSING = 'Falta el título. Sin él, la sección no sale en el CV.';

const section = (title: string, ...items: string[]): Section => ({
  id: `section-${title}`,
  title,
  items: items.map((item) => ({ id: `${title}-${item}`, title: item, bullets: [] })),
});

describe('Las secciones que suma el usuario', () => {
  it('suma varias, cada una con su título y sus elementos', async () => {
    const { saved } = openEditor();

    await userEvent.click(button('Agregar sección'));
    expect(screen.getByLabelText('Título de la sección')).toHaveFocus();
    await userEvent.keyboard('Voluntariado');
    const volunteering = region('Voluntariado');
    await userEvent.click(volunteering.getByRole('button', { name: 'Agregar elemento' }));
    expect(volunteering.getByLabelText('Título del elemento')).toHaveFocus();
    await userEvent.keyboard('Mentora');
    await userEvent.type(volunteering.getByLabelText('Organización, evento o medio'), 'Programa Ejemplo');
    await userEvent.type(volunteering.getByLabelText('Año de inicio'), '2022');
    await userEvent.click(volunteering.getByLabelText('En curso'));
    await userEvent.click(volunteering.getByRole('button', { name: 'Agregar bullet' }));
    await userEvent.keyboard('Acompaño a estudiantes.');
    await userEvent.click(button('Agregar sección'));
    await userEvent.keyboard('Premios');

    expect((await saved()).customSections).toEqual([
      {
        id: uuid,
        title: 'Voluntariado',
        items: [
          {
            id: uuid,
            title: 'Mentora',
            subtitle: 'Programa Ejemplo',
            dates: { start: '2022', end: null, current: true },
            bullets: [{ id: uuid, text: 'Acompaño a estudiantes.' }],
          },
        ],
      },
      { id: uuid, title: 'Premios', items: [] },
    ]);
  });

  it('dos con el mismo título, y uno igual al de una fija, se editan por separado', async () => {
    const twins = [section('Premios', 'Uno'), { ...section('Premios', 'Dos'), id: 'twin' }, section('Experiencia')];
    const { saved } = openEditor({ customSections: twins });
    const [, second] = screen.getAllByRole('region', { name: 'Premios' });
    expect(screen.getAllByRole('region', { name: 'Experiencia' })).toHaveLength(2);

    await userEvent.type(within(second!).getByLabelText('Título de la sección'), ' 2025');

    const { customSections, experience } = await saved();
    expect(customSections).toEqual([twins[0], { ...twins[1], title: 'Premios 2025' }, twins[2]]);
    expect(experience).toEqual([]);
  });

  it('sin título se marca en el campo, y lo demás se guarda igual', async () => {
    const { saved } = openEditor(
      { customSections: [section('', 'Mentora')] },
      { warnings: [{ field: 'content.customSections.0.title', code: 'required', detail: '' }] },
    );
    const untitled = region('Sección sin título');
    expect(untitled.getByLabelText('Título de la sección')).toHaveAccessibleDescription(MISSING);

    await userEvent.type(untitled.getByLabelText('Título del elemento'), ' senior');

    expect((await saved()).customSections[0]).toMatchObject({ title: '', items: [{ title: 'Mentora senior' }] });
  });

  it('en una recién agregada, el título que falta se marca al salir del campo', async () => {
    const { saved } = openEditor(
      {},
      { warnings: [{ field: 'content.customSections.0.title', code: 'required', detail: '' }] },
    );
    await userEvent.click(button('Agregar sección'));
    await saved();
    const title = screen.getByLabelText('Título de la sección');
    expect(title).not.toHaveAccessibleDescription();

    await userEvent.tab();

    await waitFor(() => expect(title).toHaveAccessibleDescription(MISSING));
  });

  it('borrar una con elementos pregunta; al cancelar no pasa nada', async () => {
    const sections = [section('Voluntariado', 'Mentora', 'Colecta'), section('Premios', 'Hackatón')];
    const { saved } = openEditor({ customSections: sections });

    await userEvent.click(button('Borrar sección «Voluntariado»'));
    const dialog = screen.getByRole('dialog', { name: '¿Borrar «Voluntariado»?' });
    expect(dialog).toHaveAccessibleDescription(/^Se borran también sus 2 elementos\./);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    expect(titles()).toEqual(['Voluntariado', 'Premios']);

    await userEvent.click(button('Borrar sección «Voluntariado»'));
    await userEvent.click(button('Borrar sección'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Premios' })).toHaveFocus();
    expect(screen.getByText('Borraste la sección «Voluntariado».')).toBeInTheDocument();
    expect((await saved()).customSections).toEqual([sections[1]]);
  });

  it('una sin elementos se borra directo, y sin más secciones el foco va a «Agregar sección»', async () => {
    const { saved } = openEditor({ customSections: [section('')] });

    await userEvent.click(button('Borrar sección sin título'));

    expect(button('Agregar sección')).toHaveFocus();
    expect((await saved()).customSections).toEqual([]);
  });

  it('pregunta también si el único elemento está vacío', async () => {
    openEditor({ customSections: [section('Premios', '')] });

    await userEvent.click(button('Borrar sección «Premios»'));

    expect(screen.getByRole('dialog')).toHaveAccessibleDescription(/^Se borra también su elemento\./);
  });

  it('deshace y rehace agregar, renombrar y borrar una sección, y lleva el foco a ella', async () => {
    openEditor({ customSections: [section('Voluntariado', 'Mentora')] });
    const undo = () => userEvent.click(button('Deshacer'));
    const redo = () => userEvent.click(button('Rehacer'));

    await userEvent.click(button('Agregar sección'));
    await userEvent.keyboard('Premios');
    await userEvent.click(button('Borrar sección «Voluntariado»'));
    await userEvent.click(button('Borrar sección'));
    expect(titles()).toEqual(['Premios']);

    await undo();
    expect(titles()).toEqual(['Voluntariado', 'Premios']);
    expect(screen.getByRole('region', { name: 'Voluntariado' })).toHaveFocus();
    expect(screen.getByLabelText('Título del elemento')).toHaveValue('Mentora');
    await undo();
    expect(titles()).toEqual(['Voluntariado', '']);
    expect(screen.getAllByLabelText('Título de la sección')[1]).toHaveFocus();
    await undo();
    expect(titles()).toEqual(['Voluntariado']);

    await redo();
    await redo();
    await redo();
    expect(titles()).toEqual(['Premios']);
  });

  it('deshace lo que se hace con sus elementos', async () => {
    openEditor({ customSections: [section('Charlas', 'Uno', 'Dos')] });
    const items = () =>
      screen.getAllByLabelText('Título del elemento').map((field) => (field as HTMLInputElement).value);

    await userEvent.click(button('Bajar elemento 1'));
    await userEvent.click(button('Borrar elemento 1'));
    expect(items()).toEqual(['Uno']);

    await userEvent.click(button('Deshacer'));
    expect(items()).toEqual(['Dos', 'Uno']);
    await userEvent.click(button('Deshacer'));
    expect(items()).toEqual(['Uno', 'Dos']);
    expect(screen.getByRole('listitem', { name: 'Elemento 1' })).toHaveFocus();
  });

  it('un link lleva a la sección, a su título o a un elemento', () => {
    openEditor({ customSections: [section('Voluntariado', 'Mentora'), section('Premios', 'Hackatón')] });

    reveal('customSections.1');
    expect(screen.getByRole('region', { name: 'Premios' })).toHaveFocus();
    reveal('customSections.1.title');
    expect(region('Premios').getByLabelText('Título de la sección')).toHaveFocus();
    reveal('Premios-Hackatón');
    expect(region('Premios').getByRole('listitem', { name: 'Elemento 1' })).toHaveFocus();
    reveal('customSections.7.title');
    expect(screen.getByRole('region', { name: 'Otras secciones' })).toHaveFocus();
    reveal('customSections.0.title');
    expect(region('Voluntariado').getByLabelText('Título de la sección')).toHaveFocus();
    reveal('customSections');
    expect(screen.getByRole('region', { name: 'Otras secciones' })).toHaveFocus();
  });
});
