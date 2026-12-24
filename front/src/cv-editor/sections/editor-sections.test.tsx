import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { fullContent } from '../test-content';
import { mockEditorPage, openEditor } from '../test-editor';

vi.mock('next/navigation', async (original) => ({
  ...(await original<object>()),
  useRouter: () => ({ push: vi.fn(), prefetch: vi.fn() }),
}));
mockEditorPage();

it('las secciones del editor van en el orden del papel', () => {
  openEditor();

  expect(screen.getAllByRole('heading', { level: 2 }).map((title) => title.textContent)).toEqual([
    'Contacto',
    'Resumen',
    'Experiencia',
    'Educación',
    'Proyectos',
    'Skills',
    'Idiomas',
    'Certificaciones',
    'Otras secciones',
    'Vista previa',
  ]);
});

it('abre un CV completo, y editar una sección no toca las demás', async () => {
  const { saved } = openEditor(fullContent);
  const languages = within(screen.getByRole('region', { name: 'Idiomas' }));
  expect(screen.getByLabelText('Nombre del proyecto')).toHaveValue('cv-ats-lint');
  expect(screen.getByLabelText('Tecnologías')).toHaveValue('Go, pdfium, GitHub Actions');
  expect(screen.getAllByLabelText(/^Skill \d+$/, { selector: 'textarea' })).toHaveLength(24);

  await userEvent.type(languages.getAllByLabelText('Nivel')[0]!, '!');

  const [first, ...rest] = fullContent.languages;
  expect(await saved()).toEqual({ ...fullContent, languages: [{ ...first, level: 'nativo!' }, ...rest] });
});
