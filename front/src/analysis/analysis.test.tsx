import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Analysis, AnalysisSummary, BaseCvSummary, Finding } from '@/api/client';
import { ApiError } from '@/api/problem';
import { failure, type FormAction } from '@/api/result';
import { AnalysisReport } from './analysis-report';
import { AnalysisSection } from './analysis-section';
import { cvLocationPath } from './paths';
import { durationText, findingText } from './texts';

const uuid = (last: string) => `00000000-0000-4000-8000-0000000000${last}`;
const JOB_POSTING = uuid('a1');
const CV = uuid('b1');
const JOB = uuid('c1');

const backend: BaseCvSummary = { id: CV, name: 'Backend', language: 'es', updatedAt: '2026-12-20T15:00:00.000Z' };
const frontend: BaseCvSummary = { ...backend, id: uuid('b2'), name: 'Frontend', language: 'en' };

const endMissing: Finding = {
  code: 'end_missing',
  field: 'content.experience.1.dates.end',
  elementId: JOB,
  name: 'Tester · Nubix',
  excerpt: null,
};

const analysis: Analysis = {
  id: uuid('d1'),
  jobPostingId: JOB_POSTING,
  cvId: CV,
  cvName: 'Backend',
  cvRevision: 3,
  cvChanged: false,
  removedElementIds: [],
  analyzedOn: '2026-12-24',
  parsing: {
    checks: [
      { check: 'contact', status: 'passed', findings: [] },
      { check: 'jobs', status: 'failed', findings: [endMissing] },
      { check: 'file_size', status: 'guaranteed', findings: [] },
    ],
  },
  requirements: {
    computed: {
      experience: { months: 28, uncountedJobs: 0 },
      gaps: [],
      language: { cv: 'es', jobPosting: 'es', needsEnglishCv: false },
    },
  },
};

const computed = (changes: Partial<Analysis['requirements']['computed']>): Analysis => ({
  ...analysis,
  requirements: { computed: { ...analysis.requirements.computed, ...changes } },
});

function recordingAction() {
  const sent: Record<string, FormDataEntryValue>[] = [];
  const action: FormAction<Analysis> = async (form) => {
    sent.push(Object.fromEntries(form));
    return { ok: true, data: analysis };
  };
  return { action, sent };
}

const noAction = vi.fn<FormAction<Analysis>>();
const showReport = (shown: Analysis) => render(<AnalysisReport analysis={shown} action={noAction} />);
const showSection = (props: Partial<Parameters<typeof AnalysisSection>[0]> = {}) =>
  render(<AnalysisSection baseCvs={[backend]} analyses={[]} hasText action={noAction} {...props} />);

beforeEach(() => {
  // 22:30 del 24 en Argentina (la zona fija de la suite), que en UTC ya es el 25.
  vi.useFakeTimers({ now: new Date('2026-12-25T01:30:00.000Z'), toFake: ['Date'] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  noAction.mockReset();
});

describe('Pedir un análisis desde la oferta', () => {
  it('con un solo CV base ya está elegido, y manda el día del usuario', async () => {
    const { action, sent } = recordingAction();
    showSection({ action });

    expect(screen.getByRole('combobox', { name: 'CV base' })).toHaveDisplayValue('Backend (español)');
    await userEvent.click(screen.getByRole('button', { name: 'Analizar oferta' }));

    await waitFor(() => expect(sent).toEqual([{ cvId: CV, today: '2026-12-24' }]));
  });

  it('con varios no elige por el usuario: sin elegir, lo pide en el campo y no manda nada', async () => {
    const { action, sent } = recordingAction();
    showSection({ baseCvs: [backend, frontend], action });
    const select = screen.getByRole('combobox', { name: 'CV base' });

    await userEvent.click(screen.getByRole('button', { name: 'Analizar oferta' }));
    await waitFor(() => expect(select).toHaveAccessibleDescription('Elegí un CV base.'));
    expect(sent).toEqual([]);

    await userEvent.selectOptions(select, 'Frontend (inglés)');
    await userEvent.click(screen.getByRole('button', { name: 'Analizar oferta' }));
    await waitFor(() => expect(sent).toEqual([{ cvId: frontend.id, today: '2026-12-24' }]));
  });

  it('sin ningún CV base muestra el estado vacío con la acción de crear uno', () => {
    showSection({ baseCvs: [] });

    expect(screen.getByRole('heading', { name: 'Falta un CV base para analizar' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Nuevo CV base' })).toHaveAttribute('href', '/base-cvs/new');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('una oferta sin texto deja la acción deshabilitada con el motivo', () => {
    showSection({ hasText: false });

    const button = screen.getByRole('button', { name: 'Analizar oferta' });
    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription(/Esta oferta no tiene texto/);
  });

  it('si el back lo rechaza, dice por qué', async () => {
    const problem = { status: 404, code: 'not_found', title: 'No encontrado', detail: 'No existe.' };
    showSection({ action: async () => failure(new ApiError(404, problem)) });

    await userEvent.click(screen.getByRole('button', { name: 'Analizar oferta' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('No encontramos lo que buscabas.');
  });

  it('lista los guardados, cada uno con su link', () => {
    const summary: AnalysisSummary = analysis;
    showSection({ analyses: [summary, { ...summary, id: uuid('d2'), analyzedOn: '2026-12-01' }] });

    const items = within(screen.getByRole('list', { name: 'Análisis guardados' })).getAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual([
      'Backend24 de diciembre de 2026',
      'Backend1 de diciembre de 2026',
    ]);
    expect(within(items[1]!).getByRole('link')).toHaveAttribute(
      'href',
      `/job-postings/${JOB_POSTING}/analyses/${uuid('d2')}`,
    );
  });
});

describe('Pantalla del análisis', () => {
  const row = (title: string) => screen.getByRole('heading', { name: title }).closest('li')!;

  it('cada hallazgo dice qué está mal, qué hacer y lleva al campo en el editor', () => {
    showReport(analysis);

    const jobs = row('Datos de cada puesto');
    expect(jobs).toHaveTextContent('Para corregir:');
    expect(jobs).toHaveTextContent('Falta la fecha de fin. Completala con mes y año.');
    expect(within(jobs).getByRole('link', { name: 'Experiencia: Tester · Nubix' })).toHaveAttribute(
      'href',
      `/base-cvs/${CV}#experience.1.dates.end`,
    );
  });

  it('cada fila dice de dónde sale', () => {
    showReport(computed({ gaps: [] }));

    const rows = screen.getAllByRole('heading', { level: 4 }).map((heading) => heading.closest('li')!);
    expect(rows).toHaveLength(6);
    for (const each of rows) {
      expect(each).toHaveTextContent(/Fuentes?: /);
      expect(within(each).getAllByRole('link').at(-1)).toHaveAttribute('href', expect.stringMatching(/^https:/));
    }
  });

  it('muestra solo las categorías que hay, sin puntaje ni porcentaje', () => {
    const { container } = showReport(analysis);

    expect(screen.getAllByRole('heading', { level: 2 }).map(({ textContent }) => textContent)).toEqual([
      'Parseo',
      'Requisitos',
    ]);
    expect(container).not.toHaveTextContent(
      /%|puntaje|score|\d+ de \d+ (requisitos|chequeos)|palabras clave|pendiente/i,
    );
  });

  it('un grupo de chequeos vacío no aparece', () => {
    showReport({ ...analysis, parsing: { checks: [{ check: 'contact', status: 'passed', findings: [] }] } });

    expect(screen.queryByText('Para corregir')).not.toBeInTheDocument();
    expect(screen.queryByText('Garantizado por el template')).not.toBeInTheDocument();
  });

  it('avisa que el CV cambió y deja volver a analizar con el mismo', async () => {
    const { action, sent } = recordingAction();
    render(<AnalysisReport analysis={{ ...analysis, cvChanged: true }} action={action} />);

    expect(screen.getByRole('heading', { name: 'El CV cambió después de este análisis' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Volver a analizar' }));

    await waitFor(() => expect(sent).toEqual([{ cvId: CV, today: '2026-12-24' }]));
  });

  it('un hallazgo de un elemento que ya no existe queda sin link y lo dice', () => {
    showReport({ ...analysis, cvChanged: true, removedElementIds: [JOB] });

    const jobs = row('Datos de cada puesto');
    expect(jobs).toHaveTextContent('Experiencia: Tester · Nubix. Ya no está en el CV.');
    expect(within(jobs).queryByRole('link', { name: /Tester/ })).not.toBeInTheDocument();
  });

  it('una brecha dice cuánto duró y entre qué meses', () => {
    const gap = { ...endMissing, from: '2025-01', to: '2025-08', months: 8, untilToday: false };
    showReport(computed({ gaps: [gap] }));

    expect(row('Brechas de más de 6 meses')).toHaveTextContent(
      '8 meses sin un puesto, de enero de 2025 a agosto de 2025.',
    );
  });

  it('sin experiencia muestra cero años, sin brechas ni marca de problema', () => {
    showReport(computed({ experience: { months: 0, uncountedJobs: 0 } }));

    const experience = row('Años de experiencia');
    expect(experience).toHaveTextContent('0 años');
    expect(experience).toHaveTextContent('Las pasantías también cuentan');
    expect(experience).not.toHaveTextContent(/Para (corregir|revisar)/);
    expect(screen.queryByRole('heading', { name: 'Brechas de más de 6 meses' })).not.toBeInTheDocument();
  });

  it('con todas las fechas incompletas no dice cero años', () => {
    showReport(computed({ experience: { months: 0, uncountedJobs: 2 } }));

    expect(row('Años de experiencia')).toHaveTextContent('Sin calcular. Hay 2 puestos que no se suman');
    expect(row('Años de experiencia')).not.toHaveTextContent('0 años');
    expect(row('Brechas de más de 6 meses')).toHaveTextContent('Completá las que faltan para confirmarlo.');
  });

  it('avisa si la oferta pide inglés y el CV está en español', () => {
    showReport(computed({ language: { cv: 'es', jobPosting: 'en', needsEnglishCv: true } }));

    expect(row('Idioma')).toHaveTextContent('Para revisar:');
    expect(row('Idioma')).toHaveTextContent('La oferta está en inglés y el CV, en español.');
  });
});

describe('Link de un hallazgo al editor', () => {
  it('si el CV cambió, va con el id: el índice puede ser ya el de otro elemento', () => {
    expect(cvLocationPath({ ...analysis, cvChanged: true }, endMissing)).toBe(`/base-cvs/${CV}#${JOB}`);
  });

  it('un dato de contacto no tiene id y va siempre con su ruta', () => {
    const email = { field: 'content.contact.email', elementId: null, name: null };
    expect(cvLocationPath({ ...analysis, cvChanged: true }, email)).toBe(`/base-cvs/${CV}#contact.email`);
  });
});

describe('Textos', () => {
  it.each([
    [0, '0 años'],
    [1, '1 mes'],
    [8, '8 meses'],
    [12, '1 año'],
    [13, '1 año y 1 mes'],
    [28, '2 años y 4 meses'],
  ])('%i meses se leen «%s»', (months, text) => {
    expect(durationText(months)).toBe(text);
  });

  it('una fecha dice cuál de las dos es', () => {
    const monthMissing = { ...endMissing, code: 'month_missing' as const };
    expect(findingText(monthMissing).problem).toBe('La fecha de fin tiene solo el año.');
    expect(findingText({ ...monthMissing, field: 'content.experience.1.dates.start' }).problem).toBe(
      'La fecha de inicio tiene solo el año.',
    );
  });
});
