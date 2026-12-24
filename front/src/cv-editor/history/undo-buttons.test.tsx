import { act, createEvent, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { failure } from '@/api/result';
import { CvEditor } from '../cv-editor';
import { CvSessionsProvider } from '../cv-sessions';
import type { SaveContent } from '../save-content';
import { baseCv, fullContent } from '../test-content';
import { mockEditorPage, openEditor } from '../test-editor';

vi.mock('next/navigation', async (original) => ({ ...(await original<object>()), useRouter: () => ({}) }));
mockEditorPage();

const [job] = fullContent.experience;
const oneJob = { experience: [{ ...job!, bullets: [{ id: 'bullet-a', text: 'Uno' }] }] };

const undoButton = () => screen.getByRole('button', { name: 'Deshacer' });
const redoButton = () => screen.getByRole('button', { name: 'Rehacer' });
const name = () => screen.getByLabelText<HTMLInputElement>('Nombre completo');
const bullet = (number: number) => screen.getByRole('textbox', { name: `Bullet ${number}` });
const bullets = () =>
  screen.getAllByRole<HTMLTextAreaElement>('textbox', { name: /^Bullet \d+$/ }).map(({ value }) => value);

describe('Deshacer y rehacer en el editor', () => {
  it('con los botones: editar, agregar y reordenar se deshacen en orden y se guarda cómo quedó', async () => {
    const { saved } = openEditor(oneJob);
    expect(undoButton()).toBeDisabled();
    expect(redoButton()).toBeDisabled();
    await userEvent.type(bullet(1), ' y medio');
    await userEvent.click(screen.getByRole('button', { name: /^Agregar bullet/ }));
    await userEvent.keyboard('Dos');
    await userEvent.click(screen.getByRole('button', { name: /^Subir bullet 2/ }));
    expect(bullets()).toEqual(['Dos', 'Uno y medio']);

    await userEvent.click(undoButton());
    expect(bullets()).toEqual(['Uno y medio', 'Dos']);
    expect(bullet(2)).toHaveFocus();
    await userEvent.click(undoButton());
    expect(bullets()).toEqual(['Uno y medio', '']);
    await userEvent.click(undoButton());
    expect(bullets()).toEqual(['Uno y medio']);
    expect(bullet(1)).toHaveFocus();
    await userEvent.click(undoButton());
    expect(bullets()).toEqual(['Uno']);
    expect(undoButton()).toBeDisabled();

    await userEvent.click(redoButton());
    await userEvent.click(redoButton());
    expect(bullets()).toEqual(['Uno y medio', '']);
    expect(bullet(2)).toHaveFocus();
    expect((await saved()).experience[0]!.bullets.map(({ text }) => text)).toEqual(['Uno y medio', '']);

    await userEvent.keyboard('Otro');
    expect(redoButton()).toBeDisabled();
  });

  it('con el atajo dentro de un campo, un paso por vez y sin el deshacer del navegador', async () => {
    openEditor();
    await userEvent.type(name(), 'Ana');
    await userEvent.type(screen.getByLabelText('Email'), 'ana@example.com');

    const shortcut = createEvent.keyDown(document.activeElement!, { key: 'z', ctrlKey: true });
    fireEvent(document.activeElement!, shortcut);

    expect(shortcut.defaultPrevented).toBe(true);
    expect(screen.getByLabelText('Email')).toHaveValue('');
    expect(name()).toHaveValue('Ana');

    fireEvent.keyDown(document.activeElement!, { key: 'z', ctrlKey: true });
    expect(name()).toHaveValue('');
    expect(name()).toHaveFocus();
    fireEvent.keyDown(name(), { key: 'Z', ctrlKey: true, shiftKey: true });
    expect(name()).toHaveValue('Ana');
    expect(name().selectionStart).toBe(3);
    fireEvent.keyDown(name(), { key: 'y', ctrlKey: true });
    expect(screen.getByLabelText('Email')).toHaveFocus();
  });

  it('en una Mac los atajos son con Cmd, y el botón los dice', async () => {
    vi.stubGlobal('navigator', Object.create(navigator, { platform: { value: 'MacIntel' } }));
    openEditor();
    await userEvent.type(name(), 'Ana');
    expect(undoButton()).toHaveTextContent('⌘Z');
    expect(redoButton()).toHaveTextContent('⇧⌘Z');

    fireEvent.keyDown(name(), { key: 'z', ctrlKey: true });
    expect(name()).toHaveValue('Ana');
    fireEvent.keyDown(name(), { key: 'z', metaKey: true });
    expect(name()).toHaveValue('');
    fireEvent.keyDown(name(), { key: 'z', metaKey: true, shiftKey: true });
    expect(name()).toHaveValue('Ana');
  });

  it('«Deshacer» del menú del navegador usa el historial del editor', async () => {
    openEditor();
    await userEvent.type(name(), 'Ana');

    expect(fireEvent(name(), inputEvent('historyUndo'))).toBe(false);
    expect(name()).toHaveValue('');
    fireEvent(name(), inputEvent('historyRedo'));
    expect(name()).toHaveValue('Ana');
    expect(fireEvent(name(), inputEvent('insertText'))).toBe(true);
  });

  it('a mitad de una composición del teclado no deshace nada', async () => {
    openEditor();
    await userEvent.type(name(), 'Ana');

    fireEvent.compositionStart(name());
    fireEvent.keyDown(name(), { key: 'z', ctrlKey: true });
    fireEvent(name(), inputEvent('historyUndo'));
    expect(name()).toHaveValue('Ana');

    fireEvent.compositionEnd(name());
    fireEvent.keyDown(name(), { key: 'z', ctrlKey: true });
    expect(name()).toHaveValue('');
  });

  it('no se mete con un campo que no es del CV ni con un diálogo abierto', async () => {
    openEditor(oneJob);
    await userEvent.type(name(), 'Ana');
    const search = document.body.appendChild(document.createElement('input'));
    expect(fireEvent.keyDown(search, { key: 'z', ctrlKey: true })).toBe(true);
    search.remove();

    await userEvent.click(screen.getByRole('button', { name: 'Borrar puesto 1' }));
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'z', ctrlKey: true });

    expect(name()).toHaveValue('Ana');
  });

  it('un puesto borrado vuelve entero, con el foco en él', async () => {
    openEditor(fullContent);
    const region = within(screen.getByRole('region', { name: 'Experiencia' }));
    const before = region.getAllByRole('textbox').map((field) => (field as HTMLInputElement).value);
    await userEvent.click(region.getByRole('button', { name: 'Borrar puesto 1' }));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Borrar puesto' }));

    await userEvent.click(undoButton());

    expect(region.getAllByRole('textbox').map((field) => (field as HTMLInputElement).value)).toEqual(before);
    expect(region.getByRole('listitem', { name: 'Puesto 1' })).toHaveFocus();
  });

  it('una fecha a medio escribir se descarta sola, sin deshacer lo anterior', async () => {
    openEditor({ experience: [{ ...job!, dates: { start: '2019', end: null, current: false } }] });
    const year = screen.getByLabelText('Año de inicio');
    await userEvent.type(name(), 'Ana');
    await userEvent.type(year, '{Backspace}{Backspace}');
    expect(year).toHaveValue('20');

    fireEvent.keyDown(year, { key: 'z', ctrlKey: true });
    expect(year).toHaveValue('2019');
    expect(year).toHaveFocus();
    expect(name()).toHaveValue('Ana');

    await userEvent.clear(year);
    await userEvent.type(year, '2021');
    fireEvent.keyDown(year, { key: 'z', ctrlKey: true });
    expect(year).toHaveValue('');
    fireEvent.keyDown(year, { key: 'z', ctrlKey: true });
    expect(year).toHaveValue('2019');
    fireEvent.keyDown(year, { key: 'z', ctrlKey: true });
    expect(name()).toHaveValue('');
  });

  it('con el botón, el foco vuelve a la parte de la fecha que cambió', async () => {
    openEditor({ experience: [{ ...job!, dates: { start: '2019-03', end: null, current: false } }] });
    const month = screen.getByLabelText('Mes de inicio');
    const year = screen.getByLabelText('Año de inicio');
    await userEvent.type(year, '{Backspace}8');
    await userEvent.click(undoButton());
    expect(year).toHaveValue('2019');
    expect(year).toHaveFocus();

    await userEvent.type(year, '{Backspace}{Backspace}');
    await userEvent.click(undoButton());
    expect(year).toHaveValue('2019');
    expect(year).toHaveFocus();

    await userEvent.selectOptions(month, 'ago');
    await userEvent.click(undoButton());
    expect(month).toHaveValue('03');
    expect(month).toHaveFocus();
  });

  it('empezar otra fecha después de deshacer borra lo que se podía rehacer', async () => {
    openEditor({ experience: [{ ...job!, dates: { start: '2019', end: null, current: false } }] });
    const year = screen.getByLabelText('Año de inicio');
    await userEvent.clear(year);
    await userEvent.type(year, '2021');
    await userEvent.click(undoButton());
    await userEvent.click(undoButton());
    expect(year).toHaveValue('2019');
    expect(redoButton()).toBeEnabled();

    await userEvent.type(year, '{Backspace}');
    expect(year).toHaveValue('201');
    expect(redoButton()).toBeDisabled();
  });

  it.each([
    ['Educación', 'estudio', 'Estudio', 'Título o carrera'],
    ['Idiomas', 'idioma', 'Idioma', 'Idioma'],
    ['Certificaciones', 'certificación', 'Certificación', 'Nombre de la certificación'],
  ])('en %s se deshace agregar y borrar', async (title, noun, item, label) => {
    openEditor();
    const region = within(screen.getByRole('region', { name: title }));
    await userEvent.click(region.getByRole('button', { name: `Agregar ${noun}` }));
    await userEvent.keyboard('Uno');
    await userEvent.click(region.getByRole('button', { name: `Borrar ${noun} 1` }));
    expect(region.queryByRole('listitem')).not.toBeInTheDocument();

    await userEvent.click(undoButton());
    expect(region.getByRole('textbox', { name: label })).toHaveValue('Uno');
    expect(region.getByRole('listitem', { name: `${item} 1` })).toHaveFocus();
    await userEvent.click(undoButton());
    expect(region.getByRole('textbox', { name: label })).toHaveValue('');
    expect(region.getByRole('textbox', { name: label })).toHaveFocus();
    await userEvent.click(undoButton());
    expect(region.queryByRole('listitem')).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: title })).toHaveFocus();
    expect(undoButton()).toBeDisabled();
  });

  it('en los links se deshace agregar y borrar', async () => {
    openEditor();
    await userEvent.click(screen.getByRole('button', { name: 'Agregar link' }));
    await userEvent.keyboard('ana.example.com');
    await userEvent.click(screen.getByRole('button', { name: 'Borrar link 1' }));
    expect(screen.queryByRole('textbox', { name: 'Link 1' })).not.toBeInTheDocument();

    await userEvent.click(undoButton());
    expect(screen.getByRole('textbox', { name: 'Link 1' })).toHaveValue('ana.example.com');
    expect(screen.getByRole('textbox', { name: 'Link 1' })).toHaveFocus();
    await userEvent.click(undoButton());
    await userEvent.click(undoButton());
    expect(screen.queryByRole('textbox', { name: 'Link 1' })).not.toBeInTheDocument();
    expect(undoButton()).toBeDisabled();
  });

  it('deshabilitados llevan el fondo de un botón deshabilitado', () => {
    openEditor();
    for (const button of [undoButton(), redoButton()]) {
      expect(button).toBeDisabled();
      expect(button).toHaveClass('disabled:bg-surface-tertiary', 'disabled:text-text-disabled');
    }
  });

  it('las tecnologías quedan como en el documento, sin la coma que se estaba escribiendo', async () => {
    openEditor({ projects: [{ id: 'project', name: 'Uno', technologies: ['Go'], bullets: [] }] });
    const technologies = screen.getByLabelText('Tecnologías');
    await userEvent.type(technologies, ', React, ');
    expect(technologies).toHaveValue('Go, React, ');

    fireEvent.keyDown(technologies, { key: 'z', ctrlKey: true });
    expect(technologies).toHaveValue('Go');
    fireEvent.keyDown(technologies, { key: 'z', ctrlKey: true, shiftKey: true });
    expect(technologies).toHaveValue('Go, React');
  });

  it('partir skills con una coma se deshace, y el foco sigue en la lista', async () => {
    openEditor({ skills: [{ id: 'group', name: 'Lenguajes', skills: [{ id: 'skill', name: '' }] }] });
    await userEvent.type(screen.getByRole('textbox', { name: 'Skill 1' }), 'Go, SQL');
    expect(screen.getByRole('textbox', { name: 'Skill 2' })).toHaveValue('SQL');

    const undo = () => fireEvent.keyDown(document.activeElement!, { key: 'z', ctrlKey: true });
    undo();
    expect(screen.getByRole('textbox', { name: 'Skill 2' })).toHaveValue('');
    undo();
    expect(screen.queryByRole('textbox', { name: 'Skill 2' })).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Skill 1' })).toHaveValue('Go');
    expect(screen.getByRole('textbox', { name: 'Skill 1' })).toHaveFocus();
    undo();
    expect(screen.getByRole('textbox', { name: 'Skill 1' })).toHaveValue('');
  });

  it('si el guardado falla lo dice, y el historial no se pierde', async () => {
    const unreachable: SaveContent = async () => failure(new TypeError('fetch failed'));
    render(
      <CvSessionsProvider save={unreachable}>
        <CvEditor cv={{ ...baseCv, id: 'unreachable' }} />
      </CvSessionsProvider>,
    );
    await userEvent.type(name(), 'Ana');
    await userEvent.type(screen.getByLabelText('Email'), 'ana@example.com');
    await userEvent.click(undoButton());
    await waitFor(() => expect(screen.getByText(/^Sin guardar\./)).toBeVisible(), { timeout: 3000 });

    await userEvent.click(undoButton());
    expect(name()).toHaveValue('');
    await userEvent.click(redoButton());
    await userEvent.click(redoButton());
    expect(screen.getByLabelText('Email')).toHaveValue('ana@example.com');
  });

  it('al salir del CV y volver no queda nada para deshacer', async () => {
    const save: SaveContent = () => new Promise(() => {});
    const show = (open: boolean) => (
      <CvSessionsProvider save={save}>{open && <CvEditor cv={{ ...baseCv, id: 'closed' }} />}</CvSessionsProvider>
    );
    const { rerender } = render(show(true));
    await userEvent.type(name(), 'Ana');
    rerender(show(false));
    rerender(show(true));

    expect(name()).toHaveValue('Ana');
    expect(undoButton()).toBeDisabled();
    await act(async () => {
      fireEvent.keyDown(name(), { key: 'z', ctrlKey: true });
    });
    expect(name()).toHaveValue('Ana');
  });
});

function inputEvent(inputType: string) {
  return new InputEvent('beforeinput', { inputType, bubbles: true, cancelable: true });
}
