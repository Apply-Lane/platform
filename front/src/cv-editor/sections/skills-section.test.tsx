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

const button = (name: string) => screen.getByRole('button', { name });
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

  it('Backspace en una vacía la saca y vuelve a la anterior', async () => {
    openEditor({ skills: [group('Web', 'Go', '')] });
    await userEvent.click(fields()[1]!);

    await userEvent.keyboard('{Backspace}');

    expect(names()).toEqual(['Go']);
    expect(fields()[0]).toHaveFocus();
  });

  it('se reordenan y se borran con el teclado, sin cambiar de id', async () => {
    const { saved } = openEditor({ skills: [group('Web', 'Go', 'SQL', 'C')] });

    button('Subir skill 2').focus();
    await userEvent.keyboard('{Enter}');
    expect(names()).toEqual(['SQL', 'Go', 'C']);
    expect(button('Subir skill 1')).toHaveFocus();
    button('Borrar skill 3').focus();
    await userEvent.keyboard('{Enter}');

    expect((await saved()).skills[0]!.skills).toEqual([
      { id: 'skill-SQL', name: 'SQL' },
      { id: 'skill-Go', name: 'Go' },
    ]);
  });

  it('borrar un grupo con skills pide confirmación', async () => {
    openEditor({ skills: [group('Web', 'Go', 'SQL', ' '), group('', 'C'), group('Vacío', '')] });

    await userEvent.click(button('Borrar grupo 1'));
    const dialog = screen.getByRole('dialog', { name: '¿Borrar «Web»?' });
    expect(dialog).toHaveAccessibleDescription('Se borran también sus 2 skills. No se puede deshacer.');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    await userEvent.click(button('Borrar grupo 2'));
    expect(screen.getByRole('dialog', { name: '¿Borrar este grupo?' })).toHaveAccessibleDescription(
      'Se borra también su skill. No se puede deshacer.',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    await userEvent.click(button('Borrar grupo 3'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(names()).toEqual(['Go', 'SQL', ' ', 'C']);
  });
});
