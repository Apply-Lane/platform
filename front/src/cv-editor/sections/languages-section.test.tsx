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

const languages = ['Español', 'Inglés'].map((language) => ({ id: `language-${language}`, language, level: 'nativo' }));

describe('Idiomas', () => {
  it('carga un idioma con su nivel, y el nuevo va último', async () => {
    const { saved } = openEditor({ languages: languages satisfies CvContent['languages'] });

    await userEvent.click(button('Agregar idioma'));
    const added = within(screen.getByRole('listitem', { name: 'Idioma 3' }));
    expect(added.getByLabelText('Idioma')).toHaveFocus();
    await userEvent.keyboard('Portugués');
    await userEvent.type(added.getByLabelText('Nivel'), 'básico (A2)');

    expect((await saved()).languages).toEqual([
      ...languages,
      { id: uuid, language: 'Portugués', level: 'básico (A2)' },
    ]);
  });

  it('se reordenan y se borran con el teclado', async () => {
    const { saved } = openEditor({ languages });

    button('Bajar idioma 1').focus();
    await userEvent.keyboard('{Enter}');
    expect((await saved()).languages).toEqual([languages[1], languages[0]]);
    button('Borrar idioma 1').focus();
    await userEvent.keyboard('{Enter}');
    expect((await saved()).languages).toEqual([languages[0]]);
  });

  it('marca el idioma y el nivel que faltan', () => {
    const warnings = ['language', 'level'].map((field) => ({
      field: `content.languages.0.${field}`,
      code: 'required' as const,
      detail: '',
    }));
    openEditor({ languages: [{ id: 'language-1', language: '', level: '' }] }, { warnings });
    const item = within(screen.getByRole('listitem', { name: 'Idioma 1' }));

    expect(item.getByLabelText('Idioma')).toHaveAccessibleDescription('Falta el idioma.');
    expect(item.getByLabelText('Nivel')).toHaveAccessibleDescription('Falta el nivel.');
  });
});
