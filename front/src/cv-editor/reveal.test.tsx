import { render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CvEditor } from './cv-editor';
import { CvSessionsProvider } from './cv-sessions';
import { reveal } from './reveal';
import { baseCv, fullContent } from './test-content';
import { mockEditorPage, openEditor } from './test-editor';

vi.mock('next/navigation', async (original) => ({ ...(await original<object>()), useRouter: () => ({}) }));
mockEditorPage();

const region = (name: string) => screen.getByRole('region', { name });
const job = (number: number) => within(region('Experiencia')).getByRole('listitem', { name: `Puesto ${number}` });

describe('Llevar el foco a un elemento del CV', () => {
  it('con la ruta de un campo, va al campo', () => {
    openEditor(fullContent);

    expect(reveal('experience.0.role')).toBe(true);
    expect(within(job(1)).getByLabelText('Título del puesto')).toHaveFocus();

    reveal('summary.text');
    expect(screen.getByRole('textbox', { name: 'Resumen' })).toHaveFocus();

    reveal('experience.0.dates.start');
    expect(within(job(1)).getByLabelText('Mes de inicio')).toHaveFocus();

    reveal('experience.0.dates.current');
    expect(within(job(1)).getByLabelText('Trabajo actual')).toHaveFocus();

    reveal('projects.0.technologies');
    expect(within(region('Proyectos')).getAllByLabelText('Tecnologías')[0]).toHaveFocus();
  });

  it('con el id de un elemento, va al elemento; si es un solo texto, a su campo', () => {
    openEditor(fullContent);

    expect(reveal(fullContent.experience[0]!.id)).toBe(true);
    expect(job(1)).toHaveFocus();

    reveal(fullContent.experience[0]!.bullets[1]!.id);
    expect(within(job(1)).getByRole('textbox', { name: 'Bullet 2' })).toHaveFocus();

    reveal(fullContent.summary!.id);
    expect(screen.getByRole('textbox', { name: 'Resumen' })).toHaveFocus();

    reveal(fullContent.contact.links[1]!.id);
    expect(screen.getByRole('textbox', { name: 'Link 2' })).toHaveFocus();
  });

  it('con la ruta de un elemento, de una lista o de una sección, va a cada uno', () => {
    openEditor(fullContent);

    reveal('experience.0');
    expect(job(1)).toHaveFocus();

    reveal('experience.0.bullets');
    expect(within(job(1)).getByRole('textbox', { name: 'Bullet 1' })).toHaveFocus();

    reveal('experience');
    expect(region('Experiencia')).toHaveFocus();
  });

  it('si el elemento ya no existe, la ruta lleva a lo que lo contenía y el id no hace nada', () => {
    openEditor({ ...fullContent, experience: [{ ...fullContent.experience[0]!, bullets: [] }] });

    expect(reveal('experience.0.bullets.4.text')).toBe(true);
    expect(job(1)).toHaveFocus();

    expect(reveal('experience.7.role')).toBe(true);
    expect(region('Experiencia')).toHaveFocus();

    for (const gone of [crypto.randomUUID(), 'nada.0.title', 'nada', '', '"]', '\\']) {
      expect(reveal(gone)).toBe(false);
    }
    expect(region('Experiencia')).toHaveFocus();
  });

  it('la ruta de un elemento que ya no existe nunca lleva a otro de la misma lista', () => {
    openEditor(fullContent);

    reveal('experience.0.bullets.40.text');
    expect(job(1)).toHaveFocus();

    reveal('experience.40.bullets.2');
    expect(region('Experiencia')).toHaveFocus();

    reveal('skills.0.skills.40.name');
    expect(within(region('Skills')).getByRole('listitem', { name: 'Grupo 1' })).toHaveFocus();

    reveal('contact.links.40.url');
    expect(region('Contacto')).toHaveFocus();

    reveal('customSections.0.items.5.title');
    expect(region('Voluntariado')).toHaveFocus();
  });

  it('no mueve el foco si ya está adentro del elemento', () => {
    openEditor(fullContent);
    within(job(1)).getByLabelText('Empresa').focus();

    expect(reveal(fullContent.experience[0]!.id)).toBe(true);

    expect(within(job(1)).getByLabelText('Empresa')).toHaveFocus();
  });
});

describe('Abrir el editor desde un link a un elemento', () => {
  afterEach(() => window.history.replaceState(null, '', '/'));

  const open = () =>
    render(
      <CvSessionsProvider save={() => new Promise(() => {})}>
        <CvEditor cv={{ ...baseCv, id: 'from-link', content: fullContent }} />
      </CvSessionsProvider>,
    );

  it('el foco queda en ese elemento', () => {
    window.history.replaceState(null, '', '/#experience.0.company');
    open();
    expect(within(job(1)).getByLabelText('Empresa')).toHaveFocus();
  });

  it('si ya no existe, abre el editor igual', () => {
    window.history.replaceState(null, '', `/#${crypto.randomUUID()}`);
    open();
    expect(region('Experiencia')).toBeInTheDocument();
    expect(document.body).toHaveFocus();
  });
});
