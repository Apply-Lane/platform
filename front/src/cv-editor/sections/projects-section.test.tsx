import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { CvContent } from '@/api/client';
import { mockEditorPage, openEditor, renderInEditor } from '../test-editor';
import { ProjectsSection } from './projects-section';

vi.mock('next/navigation', async (original) => ({
  ...(await original<object>()),
  useRouter: () => ({ push: vi.fn(), prefetch: vi.fn() }),
}));
mockEditorPage();

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const uuid = expect.stringMatching(/^[0-9a-f-]{36}$/);

type Project = CvContent['projects'][number];

const project = (name: string, change: Partial<Project> = {}): Project => ({
  id: `project-${name}`,
  name,
  technologies: [],
  bullets: [],
  ...change,
});
const technologies = () => screen.getByLabelText('Tecnologías');

describe('Proyectos', () => {
  it('carga un proyecto con link, fechas, tecnologías y bullets', async () => {
    const { saved } = openEditor();

    await userEvent.click(button('Agregar proyecto'));
    expect(screen.getByLabelText('Nombre del proyecto')).toHaveFocus();
    await userEvent.keyboard('Turnero');
    await userEvent.type(screen.getByLabelText('Link'), 'github.com/ana/turnero');
    await userEvent.type(technologies(), 'Go, Node.js , SQL');
    await userEvent.type(screen.getByLabelText('Año de inicio'), '2024');
    await userEvent.click(button(/^Agregar bullet/));
    await userEvent.keyboard('Lo usan 9 profesores.');

    expect((await saved()).projects).toEqual([
      {
        id: uuid,
        name: 'Turnero',
        url: 'github.com/ana/turnero',
        technologies: ['Go', 'Node.js', 'SQL'],
        dates: { start: '2024', end: null, current: false },
        bullets: [{ id: uuid, text: 'Lo usan 9 profesores.' }],
      },
    ]);
  });

  it('un proyecto sin fechas las muestra vacías, y no se agregan al editar otro dato', async () => {
    const { saved } = openEditor({ projects: [project('A')] });

    expect(screen.getByLabelText('Año de inicio')).toHaveValue('');
    await userEvent.type(screen.getByLabelText('Nombre del proyecto'), '!');

    expect((await saved()).projects).toEqual([{ ...project('A'), name: 'A!' }]);
  });

  it('las tecnologías quedan como se escriben mientras se escribe, y se ordenan al salir', async () => {
    const { saved } = openEditor({ projects: [project('A', { technologies: ['Go'] })] });
    expect(technologies()).toHaveValue('Go');

    await userEvent.type(technologies(), ',, SQL ,');
    expect(technologies()).toHaveValue('Go,, SQL ,');
    await userEvent.tab();
    expect(technologies()).toHaveValue('Go, SQL');
    expect((await saved()).projects[0]!.technologies).toEqual(['Go', 'SQL']);

    await userEvent.clear(technologies());
    expect((await saved()).projects[0]!.technologies).toEqual([]);
  });

  it('si se sale con el mouse, se ordenan recién al soltarlo: antes correrían la página y se perdería el clic', async () => {
    openEditor({ projects: [project('A')] });
    await userEvent.type(technologies(), 'Go,, SQL');
    const pressed = vi.spyOn(document, 'querySelector').mockReturnValue(document.body);

    fireEvent.blur(technologies());
    expect(technologies()).toHaveValue('Go,, SQL');
    pressed.mockRestore();
    fireEvent.pointerUp(window);

    await waitFor(() => expect(technologies()).toHaveValue('Go, SQL'));
  });

  it('elegir un mes y volver a «Sin mes» no cambia el documento', async () => {
    const { content } = renderInEditor(<ProjectsSection />, { projects: [project('A')] });
    const before = content();

    await userEvent.selectOptions(screen.getByLabelText('Mes de inicio'), 'mar');
    await userEvent.selectOptions(screen.getByLabelText('Mes de inicio'), 'Sin mes');

    expect(content()).toBe(before);
  });

  it('se pueden pegar en renglones', async () => {
    const { saved } = openEditor({ projects: [project('A')] });

    await userEvent.click(technologies());
    await userEvent.paste('• Go\n• Excel (tablas, macros)');

    expect((await saved()).projects[0]!.technologies).toEqual(['Go', 'Excel (tablas, macros)']);
  });

  it('una tecnología que ya tenía una coma no se parte al editar las demás', async () => {
    const { saved } = openEditor({ projects: [project('A', { technologies: ['Excel, Word', 'Go'] })] });

    await userEvent.type(technologies(), ', SQL');

    expect((await saved()).projects[0]!.technologies).toEqual(['Excel, Word', 'Go', 'SQL']);
  });

  it('al reordenarlos con el teclado, cada uno conserva su id', async () => {
    const { saved } = openEditor({ projects: [project('A'), project('B')] });

    button('Bajar proyecto 1').focus();
    await userEvent.keyboard('{Enter}');

    expect((await saved()).projects).toEqual([project('B'), project('A')]);
  });

  it('marca el nombre que falta y un link que no es válido', () => {
    const warnings = [
      { field: 'content.projects.0.name', code: 'required' as const, detail: '' },
      { field: 'content.projects.0.url', code: 'invalid' as const, detail: '' },
    ];
    openEditor({ projects: [project('', { url: 'http://example.com' })] }, { warnings });

    expect(screen.getByLabelText('Nombre del proyecto')).toHaveAccessibleDescription('Falta el nombre del proyecto.');
    expect(screen.getByLabelText('Link')).toHaveAccessibleDescription(/Cambiá http:\/\/ por https:\/\//);
  });

  it('el nuevo va primero, y borrar uno con bullets pide confirmación', async () => {
    const bullets = ['Uno.', 'Dos.'].map((text) => ({ id: text, text }));
    openEditor({ projects: [project('A', { bullets })] });

    await userEvent.click(button('Agregar proyecto'));
    await userEvent.click(button('Borrar proyecto 2'));

    const dialog = screen.getByRole('dialog', { name: '¿Borrar «A»?' });
    expect(dialog).toHaveAccessibleDescription(
      'Se borran también sus 2 bullets. Podés volver atrás con «Deshacer» hasta que salgas del CV.',
    );
  });
});
