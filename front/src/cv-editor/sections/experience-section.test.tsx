import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { CvContent } from '@/api/client';
import { fullContent } from '../test-content';
import { mockEditorPage, openEditor } from '../test-editor';

vi.mock('next/navigation', async (original) => ({
  ...(await original<object>()),
  useRouter: () => ({ push: vi.fn(), prefetch: vi.fn() }),
}));
mockEditorPage();

type Job = CvContent['experience'][number];

const job = (role: string, change: Partial<Job> = {}): Job => ({
  id: `job-${role}`,
  role,
  company: 'Ejemplo SA',
  dates: { start: '2024-03', end: null, current: true },
  bullets: [],
  ...change,
});
const bullets = (...texts: string[]) => texts.map((text) => ({ id: `bullet-${text}`, text }));
const button = (name: string) => screen.getByRole('button', { name });
const section = () => screen.getByRole('region', { name: 'Experiencia' });
const jobItem = (number: number) => screen.getByRole('listitem', { name: `Puesto ${number}` });
const inJob = (number: number) => within(jobItem(number));
const roles = () => screen.getAllByLabelText<HTMLInputElement>('Título del puesto').map(({ value }) => value);
const bulletTexts = () => screen.queryAllByLabelText<HTMLTextAreaElement>(/^Bullet \d+$/, { selector: 'textarea' });
const texts = () => bulletTexts().map(({ value }) => value);
const announcement = (text: string) => within(section()).getByText(text);

describe('Experiencia', () => {
  it('carga un puesto con sus fechas y bullets', async () => {
    const { saved } = openEditor();

    await userEvent.click(button('Agregar puesto'));
    expect(screen.getByLabelText('Título del puesto')).toHaveFocus();
    await userEvent.keyboard('Backend');
    await userEvent.type(screen.getByLabelText('Empresa'), 'Ejemplo SA');
    await userEvent.type(inJob(1).getByLabelText('Ubicación'), 'Rosario');
    await userEvent.selectOptions(screen.getByLabelText('Mes de inicio'), 'mar');
    await userEvent.type(screen.getByLabelText('Año de inicio'), '2022');
    await userEvent.type(screen.getByLabelText('Año de fin'), '2024');
    await userEvent.click(button('Agregar bullet'));
    expect(bulletTexts()[0]).toHaveFocus();
    await userEvent.keyboard('Migré los pagos.');

    const [saved1] = (await saved()).experience;
    expect(saved1).toEqual({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      role: 'Backend',
      company: 'Ejemplo SA',
      location: 'Rosario',
      dates: { start: '2022-03', end: '2024', current: false },
      bullets: [{ id: expect.stringMatching(/^[0-9a-f-]{36}$/), text: 'Migré los pagos.' }],
    });
  });

  it('reordena puestos y bullets con el teclado: cada uno conserva su id, el foco lo sigue y se anuncia', async () => {
    const jobs = [job('A', { bullets: bullets('uno', 'dos', 'tres') }), job('B'), job('C')];
    const { saved } = openEditor({ experience: jobs });

    button('Subir puesto 3').focus();
    await userEvent.keyboard('{Enter}');
    expect(roles()).toEqual(['A', 'C', 'B']);
    expect(button('Subir puesto 2')).toHaveFocus();
    expect(announcement('Puesto en la posición 2 de 3.')).toBeInTheDocument();
    await userEvent.keyboard('{Enter}');
    expect(button('Subir puesto 1')).toHaveFocus();
    // Ya es el primero: el botón no hace nada y no pierde el foco.
    await userEvent.keyboard('{Enter}');
    expect(button('Subir puesto 1')).toHaveFocus();
    expect(button('Subir puesto 1')).toHaveAttribute('aria-disabled', 'true');

    button('Bajar bullet 1').focus();
    await userEvent.keyboard(' ');
    expect(texts()).toEqual(['dos', 'uno', 'tres']);
    expect(button('Bajar bullet 2')).toHaveFocus();
    expect(announcement('Bullet en la posición 2 de 3.')).toBeInTheDocument();

    const [a, b, c] = jobs;
    const [uno, dos, tres] = a!.bullets;
    expect((await saved()).experience).toEqual([c, { ...a, bullets: [dos, uno, tres] }, b]);
  });

  it('las regiones que anuncian están desde el principio, y dos movimientos iguales se anuncian los dos', async () => {
    openEditor({ experience: [job('A'), job('B')] });
    const regions = [...section().querySelectorAll('[role="status"]')];

    await userEvent.click(button('Subir puesto 2'));
    const first = announcement('Puesto en la posición 1 de 2.');
    expect(regions.some((region) => region.contains(first))).toBe(true);
    await userEvent.click(button('Subir puesto 2'));
    expect(announcement('Puesto en la posición 1 de 2.')).not.toBe(first);
  });

  it('borrar un puesto con bullets pide confirmación; sin bullets se borra directo', async () => {
    const jobs = [job('A', { bullets: bullets('uno', 'dos') }), job('B', { bullets: bullets(' ') }), job('C')];
    const { saved } = openEditor({ experience: jobs });

    await userEvent.click(button('Borrar puesto 1'));
    const dialog = screen.getByRole('dialog', { name: '¿Borrar «A» en Ejemplo SA?' });
    expect(dialog).toHaveAccessibleDescription('Se borran también sus 2 bullets. No se puede deshacer.');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(roles()).toEqual(['A', 'B', 'C']);

    await userEvent.click(button('Borrar puesto 1'));
    await userEvent.click(screen.getByRole('button', { name: 'Borrar puesto' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(roles()).toEqual(['B', 'C']);
    expect(jobItem(1)).toHaveFocus();
    expect(announcement('Borraste puesto 1. Quedan 2.')).toBeInTheDocument();

    await userEvent.click(button('Borrar puesto 2'));
    expect(jobItem(1)).toHaveFocus();
    await userEvent.click(button('Borrar puesto 1'));
    expect(button('Agregar puesto')).toHaveFocus();
    expect((await saved()).experience).toEqual([]);
  });

  it('borra un bullet y deja el foco en el que ocupa su lugar', async () => {
    openEditor({ experience: [job('A', { bullets: bullets('uno', 'dos', 'tres') })] });

    await userEvent.click(button('Borrar bullet 2'));

    expect(texts()).toEqual(['uno', 'tres']);
    expect(screen.getByRole('listitem', { name: 'Bullet 2' })).toHaveFocus();
    expect(announcement('Borraste bullet 2. Quedan 2.')).toBeInTheDocument();
  });

  it('con «Actual» la fecha de fin se vacía y se deshabilita', async () => {
    const dates = { start: '2022-01', end: '2024-02', current: false };
    const { saved } = openEditor({ experience: [job('A', { dates })] });
    const current = screen.getByRole('checkbox', { name: 'Trabajo actual' });

    await userEvent.click(current);

    for (const name of ['Mes de fin', 'Año de fin']) {
      expect(screen.getByLabelText(name)).toBeDisabled();
      expect(screen.getByLabelText(name)).toHaveValue('');
    }
    expect((await saved()).experience[0]!.dates).toEqual({ start: '2022-01', end: null, current: true });

    await userEvent.click(current);
    expect(screen.getByLabelText('Año de fin')).toBeEnabled();
    expect(screen.getByLabelText('Año de fin')).toHaveValue('');
  });

  it.each([
    ['es', 'ene', 'dic'],
    ['en', 'Jan', 'Dec'],
  ] as const)('en un CV en «%s» los meses van de «%s» a «%s»', (language, january, december) => {
    openEditor({ experience: [job('A')] }, { language });
    const months = within(screen.getByLabelText('Mes de inicio')).getAllByRole('option');

    expect(months.map((month) => month.textContent)).toEqual([
      'Sin mes',
      january,
      ...Array(10).fill(expect.any(String)),
      december,
    ]);
    expect(screen.getByLabelText('Mes de inicio')).toHaveDisplayValue(language === 'es' ? 'mar' : 'Mar');
  });

  it('una fecha a medio escribir se marca al salir de ella y no llega al documento', async () => {
    const { saved } = openEditor({ experience: [job('A', { dates: { start: null, end: null, current: true } })] });
    const month = screen.getByLabelText('Mes de inicio');
    const year = screen.getByLabelText('Año de inicio');

    await userEvent.selectOptions(month, 'mar');
    expect(month).toBeValid();
    await userEvent.click(screen.getByLabelText('Empresa'));
    expect(year).toBeInvalid();
    expect(year).toHaveAccessibleDescription('Falta el año.');

    await userEvent.type(year, '20a2');
    expect(year).toHaveValue('202');
    await userEvent.tab();
    expect(year).toHaveAccessibleDescription('El año lleva cuatro números.');
    await userEvent.type(year, '4');
    expect(year).toBeValid();
    expect((await saved()).experience[0]!.dates.start).toBe('2024-03');

    await userEvent.selectOptions(month, 'Sin mes');
    expect((await saved()).experience[0]!.dates.start).toBe('2024');
  });

  it('marca lo que falta y un fin anterior al inicio con los avisos que trae el CV', () => {
    const warn = (field: string, code: 'required' | 'invalid') => ({
      field: `content.experience.${field}`,
      code,
      detail: '',
    });
    const warnings = [
      warn('0.role', 'required'),
      warn('0.company', 'required'),
      warn('0.dates.start', 'required'),
      warn('1.dates.end', 'invalid'),
    ];
    const experience = [
      job('', { company: '', dates: { start: null, end: null, current: true } }),
      job('B', { dates: { start: '2024-03', end: '2024-02', current: false } }),
    ];
    openEditor({ experience }, { warnings });

    expect(inJob(1).getByLabelText('Título del puesto')).toHaveAccessibleDescription('Falta el título del puesto.');
    expect(inJob(1).getByLabelText('Empresa')).toHaveAccessibleDescription('Falta la empresa.');
    expect(inJob(1).getByLabelText('Año de inicio')).toHaveAccessibleDescription('Falta la fecha de inicio.');
    const end = inJob(2).getByLabelText('Año de fin');
    expect(end).toHaveAccessibleDescription('Es anterior a la fecha de inicio.');
    expect(inJob(2).getByLabelText('Empresa')).toBeValid();

    // Al corregir cualquiera de las dos fechas, el aviso ya no vale.
    fireEvent.change(inJob(2).getByLabelText('Mes de inicio'), { target: { value: '01' } });
    expect(end).toBeValid();
  });

  it('un puesto recién agregado no marca lo que falta hasta que se sale de él', async () => {
    const warnings = ['role', 'company'].map((field) => ({
      field: `content.experience.0.${field}`,
      code: 'required' as const,
      detail: '',
    }));
    const { saved } = openEditor({}, { warnings });

    await userEvent.click(button('Agregar puesto'));
    await userEvent.tab();
    await saved();
    expect(screen.getByLabelText('Título del puesto')).toBeValid();

    await userEvent.click(screen.getByLabelText('Nombre completo'));
    expect(screen.getByLabelText('Título del puesto')).toBeInvalid();
    expect(screen.getByLabelText('Empresa')).toBeInvalid();
  });

  describe('texto con varias líneas en un bullet', () => {
    it('pegar una lista arma un bullet por línea, sin sus viñetas, y deja el cursor al final de lo pegado', async () => {
      const { saved } = openEditor({ experience: [job('A', { bullets: bullets('Antes. Después.', 'Último.') })] });
      const field = bulletTexts()[0]!;
      field.focus();
      field.setSelectionRange(7, 7);

      await userEvent.paste('• Uno.\n\n- Dos.\n  Tres. ');

      expect(texts()).toEqual(['Antes. • Uno.', 'Dos.', 'Tres. Después.', 'Último.']);
      expect(bulletTexts()[2]).toHaveFocus();
      expect(bulletTexts()[2]!.selectionStart).toBe('Tres. '.length);
      const saved1 = (await saved()).experience[0]!.bullets;
      expect(saved1[0]!.id).toBe('bullet-Antes. Después.');
      expect(new Set(saved1.map(({ id }) => id)).size).toBe(4);
    });

    it('Enter sigue en un bullet nuevo; en uno vacío no hace nada', async () => {
      openEditor({ experience: [job('A', { bullets: bullets('Uno.', 'Tres.') })] });
      bulletTexts()[0]!.focus();
      bulletTexts()[0]!.setSelectionRange(4, 4);

      await userEvent.keyboard('{Enter}');
      expect(bulletTexts()[1]).toHaveFocus();
      await userEvent.keyboard('{Enter}');
      expect(texts()).toEqual(['Uno.', '', 'Tres.']);
      await userEvent.keyboard('Dos.');
      expect(texts()).toEqual(['Uno.', 'Dos.', 'Tres.']);
    });
  });

  it('editar un puesto no toca los demás datos del CV', async () => {
    const { saved } = openEditor(fullContent);

    await userEvent.type(inJob(2).getByLabelText('Empresa'), '!');

    const [first, second, ...rest] = fullContent.experience;
    expect(await saved()).toEqual({
      ...fullContent,
      experience: [first, { ...second, company: `${second!.company}!` }, ...rest],
    });
  });
});
