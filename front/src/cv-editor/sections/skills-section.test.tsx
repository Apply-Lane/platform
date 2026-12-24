import { fireEvent, screen, within } from '@testing-library/react';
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

type Group = CvContent['skills'][number];

const group = (name: string, ...skills: string[]): Group => ({
  id: `group-${name}`,
  name,
  skills: skills.map((skill) => ({ id: `skill-${skill}`, name: skill })),
});
const fields = () => screen.queryAllByLabelText<HTMLTextAreaElement>(/^Skill \d+$/, { selector: 'textarea' });
const names = () => fields().map(({ value }) => value);

describe('Skills', () => {
  it('se cargan de corrido: Tab va del grupo a la primera, y coma o Enter siguen en una nueva', async () => {
    const { saved } = openEditor();

    await userEvent.click(button('Agregar grupo'));
    expect(screen.getByLabelText(/^Nombre del grupo/)).toHaveFocus();
    await userEvent.keyboard('Lenguajes');
    await userEvent.tab();
    expect(fields()[0]).toHaveFocus();
    await userEvent.keyboard('Go, C#{Enter}Excel (tablas, macros),{Enter}');

    expect(names()).toEqual(['Go', 'C#', 'Excel (tablas, macros)', '']);
    expect(fields()[3]).toHaveFocus();
    expect((await saved()).skills).toEqual([
      {
        id: uuid,
        name: 'Lenguajes',
        skills: ['Go', 'C#', 'Excel (tablas, macros)', ''].map((name) => ({ id: uuid, name })),
      },
    ]);
  });

  it('pegar «React, Node, SQL» arma una skill por nombre, cada una con su id', async () => {
    const { saved } = openEditor({ skills: [group('Web', 'Go', '')] });
    await userEvent.click(fields()[1]!);

    await userEvent.paste('React, Node, SQL');

    expect(names()).toEqual(['Go', 'React', 'Node', 'SQL']);
    expect(fields()[3]).toHaveFocus();
    const { skills } = (await saved()).skills[0]!;
    expect(skills[0]).toEqual({ id: 'skill-Go', name: 'Go' });
    expect(new Set(skills.map(({ id }) => id)).size).toBe(4);
  });

  it('pegar solo «,» no cambia nada, y lo dictado de una vez no se junta', async () => {
    openEditor({ skills: [group('Web', 'Go')] });
    await userEvent.click(fields()[0]!);
    const before = fields()[0];

    await userEvent.paste(',');
    expect(names()).toEqual(['Go']);
    expect(fields()[0]).toBe(before);
    expect(screen.getByText('Guardado')).toBeInTheDocument();

    fireEvent.change(fields()[0]!, { target: { value: 'Go, Node' } });
    expect(names()).toEqual(['Go', 'Node']);
  });

  it('pegar «Lenguajes: C#, Go» en un grupo vacío le pone nombre, y en uno que ya tiene, no', async () => {
    const { saved } = openEditor({ skills: [group('', ''), group('Web', '')] });

    await userEvent.click(fields()[0]!);
    await userEvent.paste('Lenguajes: C#, Go');
    await userEvent.click(fields()[2]!);
    await userEvent.paste('Datos: SQL, R');

    const skills = (await saved()).skills.map(({ name, skills }) => [name, ...skills.map((skill) => skill.name)]);
    expect(skills).toEqual([
      ['Lenguajes', 'C#', 'Go'],
      ['Web', 'Datos: SQL', 'R'],
    ]);
  });

  it('una coma de más se deshace con Backspace, sin perder el espacio ni el id', async () => {
    const { saved } = openEditor({ skills: [group('Web', 'React Native')] });
    await userEvent.click(fields()[0]!);
    fields()[0]!.setSelectionRange(5, 5);

    await userEvent.keyboard(',');
    expect(names()).toEqual(['React ', 'Native']);
    await userEvent.keyboard('{Backspace}');

    expect((await saved()).skills[0]!.skills).toEqual([{ id: 'skill-React Native', name: 'React Native' }]);
  });

  it('Backspace en una vacía la saca y vuelve a la anterior', async () => {
    openEditor({ skills: [group('Web', 'Go', '')] });
    await userEvent.click(fields()[1]!);

    await userEvent.keyboard('{Backspace}');

    expect(names()).toEqual(['Go']);
    expect(fields()[0]).toHaveFocus();
  });

  it('se reordenan y se borran con el teclado, sin cambiar de id', async () => {
    const { saved } = openEditor({ skills: [group('Web', 'Go', 'SQL', 'C')] });

    button(/^Subir skill 2/).focus();
    await userEvent.keyboard('{Enter}');
    expect(names()).toEqual(['SQL', 'Go', 'C']);
    expect(button(/^Subir skill 1/)).toHaveFocus();
    button(/^Borrar skill 3/).focus();
    await userEvent.keyboard('{Enter}');

    expect((await saved()).skills[0]!.skills).toEqual([
      { id: 'skill-SQL', name: 'SQL' },
      { id: 'skill-Go', name: 'Go' },
    ]);
  });

  it('los grupos se reordenan y se borran con el teclado, sin cambiar de id', async () => {
    const { saved } = openEditor({ skills: [group('Web', 'Go'), group('Datos', 'SQL'), group('Vacío', '')] });

    button('Subir grupo 2').focus();
    await userEvent.keyboard('{Enter}');
    expect(button('Subir grupo 1')).toHaveFocus();
    button('Borrar grupo 3').focus();
    await userEvent.keyboard('{Enter}');

    expect((await saved()).skills).toEqual([group('Datos', 'SQL'), group('Web', 'Go')]);
  });

  it('borrar un grupo con skills pide confirmación', async () => {
    openEditor({ skills: [group('Web', 'Go', 'SQL', ' '), group('', 'C'), group('Vacío', '')] });

    await userEvent.click(button('Borrar grupo 1'));
    const dialog = screen.getByRole('dialog', { name: '¿Borrar «Web»?' });
    expect(dialog).toHaveAccessibleDescription(
      'Se borran también sus 2 skills. Podés volver atrás con «Deshacer» hasta que salgas del CV.',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    await userEvent.click(button('Borrar grupo 2'));
    expect(screen.getByRole('dialog', { name: '¿Borrar este grupo?' })).toHaveAccessibleDescription(
      'Se borra también su skill. Podés volver atrás con «Deshacer» hasta que salgas del CV.',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    await userEvent.click(button('Borrar grupo 3'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(names()).toEqual(['Go', 'SQL', ' ', 'C']);
  });

  it('un texto enorme pegado queda entero en su campo, sin repartirlo en miles de skills', async () => {
    openEditor({ skills: [{ id: 'group', name: '', skills: [{ id: 'skill', name: '' }] }] });
    const huge = 'ab, '.repeat(3_000);

    await userEvent.click(screen.getByRole('textbox', { name: 'Skill 1' }));
    await userEvent.paste(huge);

    expect(screen.getAllByRole('textbox', { name: /^Skill \d+$/ })).toHaveLength(1);
    expect(screen.getByRole('textbox', { name: 'Skill 1' })).toHaveValue(huge);
  });
});
