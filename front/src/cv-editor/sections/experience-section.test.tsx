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
const button = (name: string | RegExp) => screen.getByRole('button', { name });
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
    await userEvent.click(button(/^Agregar bullet/));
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

  it('un puesto nuevo va primero, con el foco en su título; un bullet nuevo va último', async () => {
    openEditor({ experience: [job('A', { bullets: bullets('uno') }), job('B')] });

    await userEvent.click(button('Agregar puesto'));
    expect(roles()).toEqual(['', 'A', 'B']);
    expect(inJob(1).getByLabelText('Título del puesto')).toHaveFocus();

    await userEvent.click(inJob(2).getByRole('button', { name: /^Agregar bullet/ }));
    expect(texts()).toEqual(['uno', '']);
    expect(bulletTexts()[1]).toHaveFocus();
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

    button(/^Bajar bullet 1/).focus();
    await userEvent.keyboard(' ');
    expect(texts()).toEqual(['dos', 'uno', 'tres']);
    expect(button(/^Bajar bullet 2/)).toHaveFocus();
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
    expect(dialog).toHaveAccessibleDescription(
      'Se borran también sus 2 bullets. Podés volver atrás con «Deshacer» hasta que salgas del CV.',
    );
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

    await userEvent.click(button(/^Borrar bullet 2/));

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

  it('corregir una fecha que estaba bien no la borra: vale la última completa hasta que se complete otra', async () => {
    const dates = { start: '2022-03', end: '2024-05', current: false };
    const { saved } = openEditor({ experience: [job('A', { dates })] });
    const year = screen.getByLabelText('Año de inicio');
    const savedDates = async () => (await saved()).experience[0]!.dates;

    await userEvent.type(year, '{Backspace}');
    expect(year).toHaveValue('202');
    expect(year).toBeValid();
    await userEvent.type(screen.getByLabelText('Empresa'), '!');
    expect(await savedDates()).toEqual(dates);
    expect(year).toHaveValue('202');
    expect(year).toHaveAccessibleDescription('El año lleva cuatro números. Mientras tanto queda mar 2022.');

    // Al volver para corregirlo, el aviso sigue hasta que la fecha esté completa.
    await userEvent.click(year);
    expect(year).toBeInvalid();
    await userEvent.keyboard('{Backspace}');
    expect(year).toHaveAccessibleDescription('El año lleva cuatro números. Mientras tanto queda mar 2022.');
    await userEvent.keyboard('2');
    expect(year).toBeInvalid();

    await userEvent.type(year, '1');
    expect(await savedDates()).toEqual({ ...dates, start: '2021-03' });
    expect(year).toBeValid();

    await userEvent.clear(year);
    await userEvent.type(screen.getByLabelText('Empresa'), '!');
    expect(year).toHaveAccessibleDescription('Falta el año. Mientras tanto queda mar 2021.');
    expect(await savedDates()).toEqual({ ...dates, start: '2021-03' });
    await userEvent.selectOptions(screen.getByLabelText('Mes de inicio'), 'Sin mes');
    expect(await savedDates()).toEqual({ ...dates, start: null });
  });

  it('mientras se escribe el año no se avisa que falta la fecha', async () => {
    const warnings = [{ field: 'content.experience.0.dates.start', code: 'required' as const, detail: '' }];
    const dates = { start: null, end: null, current: true };
    const { saved } = openEditor({ experience: [job('A', { dates })] }, { warnings });
    const year = screen.getByLabelText('Año de inicio');
    expect(year).toHaveAccessibleDescription('Falta la fecha de inicio.');

    await userEvent.type(year, '20');
    await saved();
    expect(year).toBeValid();
    await userEvent.tab();
    expect(year).toHaveAccessibleDescription('El año lleva cuatro números.');
  });

  it('marca lo que falta, un fin anterior al inicio y un año imposible con los avisos que trae el CV', () => {
    const warn = (field: string, code: 'required' | 'invalid') => ({
      field: `content.experience.${field}`,
      code,
      detail: '',
    });
    const warnings = [
      warn('0.role', 'required'),
      warn('0.company', 'required'),
      warn('0.dates.start', 'required'),
      warn('1.dates', 'invalid'),
      warn('2.dates.start', 'invalid'),
      warn('2.dates.end', 'invalid'),
    ];
    const experience = [
      job('', { company: '', dates: { start: null, end: null, current: true } }),
      job('B', { dates: { start: '2024-03', end: '2024-02', current: false } }),
      job('C', { dates: { start: '0000', end: '9999', current: false } }),
    ];
    openEditor({ experience }, { warnings });

    expect(inJob(1).getByLabelText('Título del puesto')).toHaveAccessibleDescription('Falta el título del puesto.');
    expect(inJob(1).getByLabelText('Empresa')).toHaveAccessibleDescription('Falta la empresa.');
    expect(inJob(1).getByLabelText('Año de inicio')).toHaveAccessibleDescription('Falta la fecha de inicio.');
    const end = inJob(2).getByLabelText('Año de fin');
    expect(end).toHaveAccessibleDescription('Es anterior a la fecha de inicio.');
    expect(inJob(2).getByLabelText('Empresa')).toBeValid();
    for (const name of ['Año de inicio', 'Año de fin']) {
      expect(inJob(3).getByLabelText(name)).toHaveAccessibleDescription('El año está fuera de rango. Revisalo.');
    }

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

  describe('los bullets se escriben como una lista', () => {
    /** Un puesto con esos bullets, y el cursor o la selección en el primero. */
    function openBullets(all: string[], start: number, end = start) {
      const editor = openEditor({ experience: [job('A', { bullets: bullets(...all) })] });
      bulletTexts()[0]!.focus();
      bulletTexts()[0]!.setSelectionRange(start, end);
      return { savedBullets: async () => (await editor.saved()).experience[0]!.bullets };
    }

    it('pegar una lista arma un bullet por renglón y deja el cursor al final de lo pegado', async () => {
      const { savedBullets } = openBullets(['Antes. Después.', 'Último.'], 7);

      await userEvent.paste('• Uno.\n\n- Dos.\n  Tres. ');

      expect(texts()).toEqual(['Antes.', 'Uno.', 'Dos.', 'Tres. Después.', 'Último.']);
      expect(bulletTexts()[3]).toHaveFocus();
      expect(bulletTexts()[3]!.selectionStart).toBe('Tres. '.length);
      const saved = await savedBullets();
      expect(saved[0]!.id).toBe('bullet-Antes. Después.');
      expect(new Set(saved.map(({ id }) => id)).size).toBe(5);
    });

    it('pegar al principio de un bullet no le cambia el id al texto que ya estaba', async () => {
      const { savedBullets } = openBullets(['- 20 % de churn'], 0);

      await userEvent.paste('• Uno.\n• Dos.\n');

      expect(await savedBullets()).toEqual([
        { id: expect.any(String), text: 'Uno.' },
        { id: expect.any(String), text: 'Dos.' },
        { id: 'bullet-- 20 % de churn', text: '- 20 % de churn' },
      ]);
    });

    it('pegar un renglón con su salto final no parte el bullet', async () => {
      openBullets(['Bajé el churn.'], 5, 7);

      await userEvent.paste('un 20 % el\n');

      expect(texts()).toEqual(['Bajé un 20 % el churn.']);
      expect(bulletTexts()[0]!.selectionStart).toBe('Bajé un 20 % el'.length);
    });

    it('Enter sigue en un bullet nuevo; en uno vacío no cambia nada', async () => {
      const { savedBullets } = openBullets(['Uno.', 'Tres.'], 4);

      await userEvent.keyboard('{Enter}');
      expect(bulletTexts()[1]).toHaveFocus();
      const [, empty] = await savedBullets();
      await userEvent.keyboard('{Enter}');
      expect(texts()).toEqual(['Uno.', '', 'Tres.']);
      expect(screen.getByText('Guardado')).toBeInTheDocument();
      await userEvent.keyboard('Dos.');
      expect(texts()).toEqual(['Uno.', 'Dos.', 'Tres.']);
      expect((await savedBullets())[1]).toEqual({ ...empty, text: 'Dos.' });
    });

    it('Enter con texto seleccionado hasta el final lo borra y sigue en un bullet nuevo', async () => {
      openBullets(['Uno. Sobra.'], 4, 11);

      await userEvent.keyboard('{Enter}');

      expect(texts()).toEqual(['Uno.', '']);
      expect(bulletTexts()[1]).toHaveFocus();
    });

    it('Backspace al principio de un bullet lo une con el anterior, con el cursor en la unión', async () => {
      const { savedBullets } = openBullets(['programación', 'Dos.'], 6);
      await userEvent.keyboard('{Enter}');
      expect(texts()).toEqual(['progra', 'mación', 'Dos.']);

      await userEvent.keyboard('{Backspace}');
      expect(texts()).toEqual(['programación', 'Dos.']);
      expect(bulletTexts()[0]).toHaveFocus();
      expect(bulletTexts()[0]!.selectionStart).toBe(6);
      expect((await savedBullets())[0]!.id).toBe('bullet-programación');

      // Con el cursor en otro lado borra como siempre, y el primero no tiene con qué unirse.
      await userEvent.keyboard('{Backspace}');
      expect(texts()).toEqual(['progrmación', 'Dos.']);
      bulletTexts()[0]!.setSelectionRange(0, 0);
      await userEvent.keyboard('{Backspace}');
      expect(texts()).toEqual(['progrmación', 'Dos.']);
    });

    it('Enter y Backspace entre dos palabras las dejan como estaban, y salir del campo no cambia nada', async () => {
      const { savedBullets } = openBullets(['hola mundo'], 4);
      await userEvent.keyboard('{Enter}');
      expect((await savedBullets()).map(({ text }) => text)).toEqual(['hola ', 'mundo']);
      await userEvent.click(screen.getByLabelText('Empresa'));
      expect(screen.getByText('Guardado')).toBeInTheDocument();

      bulletTexts()[1]!.focus();
      bulletTexts()[1]!.setSelectionRange(0, 0);
      await userEvent.keyboard('{Backspace}');

      expect(texts()).toEqual(['hola mundo']);
    });

    it('al unirse con uno que solo tiene espacios, el texto conserva su id', async () => {
      const { savedBullets } = openBullets([' ', 'Dos.'], 0);
      bulletTexts()[1]!.focus();
      bulletTexts()[1]!.setSelectionRange(0, 0);

      await userEvent.keyboard('{Backspace}');

      expect(await savedBullets()).toEqual([{ id: 'bullet-Dos.', text: ' Dos.' }]);
    });

    it('Backspace en un bullet vacío lo saca, y unido a uno vacío conserva su id', async () => {
      const { savedBullets } = openBullets(['', 'Dos.'], 0);
      bulletTexts()[1]!.focus();
      bulletTexts()[1]!.setSelectionRange(0, 0);

      await userEvent.keyboard('{Backspace}');

      expect(await savedBullets()).toEqual([{ id: 'bullet-Dos.', text: 'Dos.' }]);
      expect(bulletTexts()[0]).toHaveFocus();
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
