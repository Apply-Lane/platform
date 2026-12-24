import { act, cleanup, render as renderAlone, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { redirect } from 'next/navigation';
import { Component, useEffect, useState, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Analysis, AnalysisSummary, BaseCvSummary, Finding } from '@/api/client';
import { ApiError } from '@/api/problem';
import { failure, type FormAction } from '@/api/result';
import { CvSessionsProvider, useCvSessions } from '@/cv-editor/cv-sessions';
import type { SaveContent } from '@/cv-editor/save-content';
import type { Sessions } from '@/cv-editor/sessions';
import { RefreshAfterEdits } from '@/cv-editor/refresh-after-edits';
import { baseCv, fullContent } from '@/cv-editor/test-content';
import { AnalysisDescription } from './analysis-description';
import { AnalysisScreen } from './analysis-screen';
import { AnalysisSection } from './analysis-section';
import { AnalysisUpdated } from './analysis-updated';
import { cvLocationPath } from './paths';
import { Reanalyze, ReanalyzeForm } from './reanalyze';
import { CHECK_TEXTS, durationText, fieldLinkText, findingText } from './texts';

const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock('next/navigation', async (original) => ({ ...(await original<object>()), useRouter: () => router }));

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
  jobPostingChanged: false,
  removedElementIds: [],
  analyzedOn: '2026-12-24',
  createdAt: '2026-12-24T13:05:00.000Z',
  parsing: {
    checks: [
      { check: 'contact', status: 'passed', findings: [] },
      { check: 'jobs', status: 'failed', findings: [endMissing] },
      { check: 'file_size', status: 'guaranteed', findings: [] },
    ],
  },
  requirements: {
    computed: {
      experience: { months: 28, uncountedJobs: 0, notStartedJobs: 0 },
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

let sessions: Sessions;
/** Qué contesta el back a cada guardado de un CV. */
const save = vi.fn<SaveContent>();

function WithSessions({ children }: { children: ReactNode }) {
  return (
    <CvSessionsProvider save={save}>
      <GrabSessions />
      {children}
    </CvSessionsProvider>
  );
}
function GrabSessions() {
  const current = useCvSessions();
  useEffect(() => {
    sessions = current;
  }, [current]);
  return null;
}
const render = (page: ReactNode) => renderAlone(page, { wrapper: WithSessions });

const noAction = vi.fn<FormAction<Analysis>>();
const screenOf = (shown: Analysis, action: FormAction<Analysis> = noAction) => (
  <AnalysisScreen jobPosting={{ role: 'Backend junior', company: 'Nubix' }} analysis={shown} action={action} />
);
const showReport = (shown: Analysis) => render(screenOf(shown));
const reanalyzeButton = (action: FormAction<Analysis>, from = analysis) => (
  <ReanalyzeForm key={`${from.createdAt}-form`} analysis={from} action={action}>
    <Reanalyze variant="secondary" />
  </ReanalyzeForm>
);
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
  save.mockReset();
  router.refresh.mockReset();
  sessionStorage.clear();
});

const WRONG_TODAY = {
  status: 400,
  code: 'validation_failed',
  title: 'Datos inválidos',
  detail: 'Hay campos con problemas.',
  errors: [{ field: 'today', code: 'invalid', detail: 'No es el día de hoy.' }],
};
const WRONG_CLOCK = /^La fecha de tu dispositivo no es correcta\. Corregila y volvé a intentar\.$/;

describe('Pedir un análisis desde la oferta', () => {
  it('con un solo CV base ya está elegido, y manda el día del usuario', async () => {
    const { action, sent } = recordingAction();
    showSection({ action });

    expect(screen.getByRole('combobox', { name: 'CV base' })).toHaveDisplayValue('Backend (español)');
    await userEvent.click(screen.getByRole('button', { name: 'Analizar oferta' }));

    await waitFor(() => expect(sent).toEqual([{ cvId: CV, today: '2026-12-24' }]));
  });

  it('con varios no elige por el usuario: sin elegir, el back lo pide y se ve en el campo', async () => {
    const { action, sent } = recordingAction();
    const problem = {
      status: 400,
      code: 'validation_failed',
      title: 'Datos inválidos',
      detail: 'Hay campos con problemas.',
      errors: [{ field: 'cvId', code: 'required', detail: 'Falta este campo.' }],
    };
    showSection({
      baseCvs: [backend, frontend],
      action: async (form) => (form.get('cvId') ? action(form) : failure(new ApiError(400, problem))),
    });
    const select = screen.getByRole('combobox', { name: 'CV base' });

    await userEvent.click(screen.getByRole('button', { name: 'Analizar oferta' }));
    await waitFor(() => expect(select).toHaveAccessibleDescription('Completá este campo.'));
    expect(select).toHaveFocus();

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

  it('mientras analiza, el botón no pierde el foco y no manda otra vez', async () => {
    let finish = () => {};
    const action = vi.fn<FormAction<Analysis>>(
      () => new Promise((resolve) => (finish = () => resolve({ ok: true, data: analysis }))),
    );
    showSection({ action });

    await userEvent.click(screen.getByRole('button', { name: 'Analizar oferta' }));

    const button = screen.getByRole('button', { name: 'Analizando oferta' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(action).toHaveBeenCalledOnce();
    await act(async () => finish());
  });

  it('si el back lo rechaza, dice por qué', async () => {
    const problem = { status: 422, code: 'job_posting_without_text', title: 'Sin texto', detail: 'No tiene texto.' };
    showSection({ action: async () => failure(new ApiError(404, problem)) });

    await userEvent.click(screen.getByRole('button', { name: 'Analizar oferta' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('La oferta no tiene texto');
  });

  describe('con algo del CV sin guardar', () => {
    const edit = () => act(async () => sessions.open({ ...baseCv, id: CV }).document.change(() => fullContent));

    it('lo guarda antes de analizar', async () => {
      const { action, sent } = recordingAction();
      let finish = () => {};
      save.mockImplementation(async (_id, { revision }) => {
        await new Promise<void>((resolve) => (finish = resolve));
        return { ok: true, data: { revision: revision + 1, updatedAt: '2026-12-24T12:00:00.000Z', warnings: [] } };
      });
      showSection({ action });
      await edit();

      await userEvent.click(screen.getByRole('button', { name: 'Analizar oferta' }));
      expect(save).toHaveBeenCalledOnce();
      expect(sent).toEqual([]);

      await act(async () => finish());
      await waitFor(() => expect(sent).toHaveLength(1));
    });

    it.each([
      ['analizar', 'Analizar oferta', (action: FormAction<Analysis>) => showSection({ action })],
      ['volver a analizar', 'Volver a analizar', (action: FormAction<Analysis>) => render(reanalyzeButton(action))],
    ])('si no se puede guardar, %s no sigue y dice por qué', async (_, button, show) => {
      const { action, sent } = recordingAction();
      save.mockResolvedValue(failure(new TypeError('sin conexión')));
      show(action);
      await edit();

      await userEvent.click(screen.getByRole('button', { name: button }));

      expect(await screen.findByRole('alert')).toHaveTextContent('Este CV tiene cambios sin guardar.');
      expect(sent).toEqual([]);
    });

    it('si al guardar resulta que se borró en otra pestaña, lo dice y pide la lista nueva', async () => {
      const { action, sent } = recordingAction();
      const gone = { status: 404, code: 'not_found', title: 'No encontrado', detail: 'No existe.' };
      save.mockResolvedValue(failure(new ApiError(404, gone)));
      showSection({ action, baseCvs: [backend, frontend] });
      await edit();
      await userEvent.selectOptions(screen.getByRole('combobox', { name: 'CV base' }), 'Backend (español)');

      await userEvent.click(screen.getByRole('button', { name: 'Analizar oferta' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Este CV ya no existe: se borró en otra pestaña. Elegí otro.',
      );
      expect(router.refresh).toHaveBeenCalledOnce();
      expect(sent).toEqual([]);
    });

    describe('la pantalla del análisis se entera de que el CV cambió mientras se vuelve a analizar', () => {
      const saved = (revision: number) => ({
        ok: true as const,
        data: { revision: revision + 1, updatedAt: '2026-12-24T12:01:00.000Z', warnings: [] },
      });
      const OUTDATED = { name: 'El CV cambió después de este análisis' };

      /** La página, con `refresh()` como la de Next: trae el análisis marcado como viejo. */
      function Page({ action }: { action: FormAction<Analysis> }) {
        const [cvChanged, setCvChanged] = useState(false);
        useEffect(() => {
          router.refresh.mockImplementation(() => setCvChanged(true));
        }, []);
        return (
          <>
            <RefreshAfterEdits loadedAt={Date.parse(`2026-12-24T12:0${cvChanged ? 2 : 0}:00.000Z`)} />
            {screenOf({ ...analysis, cvChanged }, action)}
          </>
        );
      }

      it('si después falla, dice por qué', async () => {
        save.mockImplementation(async (_id, { revision }) => saved(revision));
        let finish = () => {};
        const answered = new Promise<void>((resolve) => (finish = resolve));
        render(<Page action={() => answered.then(() => failure(new TypeError('sin conexión')))} />);
        await edit();

        await userEvent.click(screen.getByRole('button', { name: 'Volver a analizar' }));
        expect(await screen.findByRole('heading', OUTDATED)).toBeInTheDocument();
        const button = screen.getByRole('button', { name: 'Analizando' });
        expect(button).toHaveAttribute('aria-disabled', 'true');
        expect(button).toBeEnabled();

        await act(async () => finish());
        expect(await screen.findByRole('alert')).not.toBeEmptyDOMElement();
        expect(screen.getByRole('button', { name: 'Volver a analizar' })).toBeEnabled();
      });

      it('si todavía faltaba guardar algo más, analiza cuando termina', async () => {
        const { action, sent } = recordingAction();
        let finish = () => {};
        const second = new Promise<void>((resolve) => (finish = resolve));
        save.mockImplementationOnce(async (_id, { revision }) => {
          // Se siguió escribiendo mientras se guardaba lo anterior.
          sessions
            .open({ ...baseCv, id: CV })
            .document.change((content) => ({ ...content, summary: { id: uuid('e1'), text: 'Algo más' } }));
          return saved(revision);
        });
        save.mockImplementationOnce(async (_id, { revision }) => second.then(() => saved(revision)));
        render(<Page action={action} />);
        await edit();

        await userEvent.click(screen.getByRole('button', { name: 'Volver a analizar' }));
        expect(await screen.findByRole('heading', OUTDATED)).toBeInTheDocument();
        await waitFor(() => expect(save).toHaveBeenCalledTimes(2), { timeout: 3_000 });
        expect(sent).toEqual([]);

        await act(async () => finish());
        await waitFor(() => expect(sent).toHaveLength(1));
      });
    });
  });

  it('con un CV borrado en otra pestaña lo dice, y no elige otro por el usuario', async () => {
    const gone = { status: 404, code: 'not_found', title: 'No encontrado', detail: 'No existe.' };
    const other = { ...frontend, id: uuid('b3'), name: 'Mobile' };
    const section = (baseCvs: BaseCvSummary[]) => (
      <AnalysisSection baseCvs={baseCvs} analyses={[]} hasText action={async () => failure(new ApiError(404, gone))} />
    );
    const { rerender } = render(section([backend, frontend, other]));
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'CV base' }), 'Backend (español)');
    await userEvent.click(screen.getByRole('button', { name: 'Analizar oferta' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Este CV ya no existe: se borró en otra pestaña. Elegí otro.',
    );
    // La lista nueva, como la trae `refresh()`.
    rerender(section([frontend, other]));
    expect(screen.getByRole('combobox', { name: 'CV base' })).toHaveDisplayValue('Elegí un CV base');
  });

  it('con la fecha del dispositivo mal, dice qué corregir: el día no es un campo que se vea', async () => {
    showSection({ action: async () => failure(new ApiError(400, WRONG_TODAY)) });

    await userEvent.click(screen.getByRole('button', { name: 'Analizar oferta' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(WRONG_CLOCK);
  });

  it('dos del mismo CV en el mismo día se distinguen por la hora, también en el nombre del link', () => {
    const summary: AnalysisSummary = analysis;
    showSection({ analyses: [summary, { ...summary, id: uuid('d2'), createdAt: '2026-12-24T12:40:00.000Z' }] });

    const list = within(screen.getByRole('list', { name: 'Análisis guardados' }));
    expect(list.getAllByRole('link')).toHaveLength(2);
    expect(list.getByRole('link', { name: /^Backend.*24 de diciembre de 2026.*10:05/ })).toBeInTheDocument();
    expect(list.getByRole('link', { name: /^Backend.*24 de diciembre de 2026.*9:40/ })).toHaveAttribute(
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
    expect(within(jobs).getByRole('link', { name: 'Experiencia: Tester · Nubix, fecha de fin' })).toHaveAttribute(
      'href',
      `/base-cvs/${CV}#experience.1.dates.end`,
    );
  });

  it('dos hallazgos del mismo puesto llevan links que se distinguen', () => {
    const startMissing: Finding = { ...endMissing, code: 'start_missing', field: 'content.experience.1.dates.start' };
    showReport({
      ...analysis,
      parsing: { checks: [{ check: 'jobs', status: 'failed', findings: [startMissing, endMissing] }] },
    });

    const links = within(row('Datos de cada puesto')).getAllByRole('link', { name: /^Experiencia/ });
    expect(links.map(({ textContent }) => textContent)).toEqual([
      'Experiencia: Tester · Nubix, fecha de inicio',
      'Experiencia: Tester · Nubix, fecha de fin',
    ]);
  });

  it('el encabezado dice que se comparó la oferta, no la empresa', () => {
    render(<AnalysisDescription company="Nubix Pagos" analysis={analysis} />);

    expect(screen.getByText(/^Oferta de/)).toHaveTextContent(
      /^Oferta de Nubix Pagos, comparada con el CV base «Backend» el 24 de diciembre de 2026/,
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
    render(screenOf({ ...analysis, cvChanged: true }, action));

    expect(screen.getByRole('heading', { name: 'El CV cambió después de este análisis' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Volver a analizar' }));

    await waitFor(() => expect(sent).toEqual([{ cvId: CV, today: '2026-12-24' }]));
  });

  it('avisa si se corrigió el idioma de la oferta', () => {
    showReport({ ...analysis, jobPostingChanged: true });

    expect(
      screen.getByRole('heading', { name: 'El idioma de la oferta cambió después de este análisis' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Volver a analizar' })).toBeInTheDocument();
  });

  it('un hallazgo de un elemento que ya no existe queda sin link y lo dice', () => {
    showReport({ ...analysis, cvChanged: true, removedElementIds: [JOB] });

    const jobs = row('Datos de cada puesto');
    expect(jobs).toHaveTextContent('Experiencia: Tester · Nubix. Ya no está en el CV.');
    expect(within(jobs).queryByRole('link', { name: /Tester/ })).not.toBeInTheDocument();
  });

  it('una brecha dice cuánto duró y entre qué meses', () => {
    const gap = { ...endMissing, from: '2025-01', to: '2025-08', months: 8, untilToday: false, mayBeCovered: false };
    showReport(computed({ gaps: [gap] }));

    expect(row('Brechas de más de 6 meses')).toHaveTextContent(
      '8 meses sin un puesto, de enero de 2025 a agosto de 2025.',
    );
    expect(screen.getByRole('link', { name: 'Revisar la fecha de fin de Tester · Nubix' })).toBeInTheDocument();
  });

  it('una brecha que puede cubrir un puesto con las fechas incompletas no se da por cierta', () => {
    const start = { ...endMissing, field: 'content.experience.1.dates.start', name: null };
    const gap = { ...start, from: '2017-01', to: '2018-12', months: 24, untilToday: false, mayBeCovered: true };
    showReport(computed({ gaps: [gap] }));

    const gaps = row('Brechas de más de 6 meses');
    expect(gaps).toHaveTextContent('Quizás haya una brecha, de enero de 2017 a diciembre de 2018.');
    expect(within(gaps).getByRole('link', { name: 'Revisar la fecha de inicio del puesto 2' })).toBeInTheDocument();
    expect(gaps).toHaveTextContent('Puede cubrirla un puesto al que le faltan fechas o las tiene mal.');
    expect(gaps).not.toHaveTextContent('sin un puesto');
    expect(gaps).not.toHaveTextContent('Si en ese tiempo');
  });

  it('un puesto que todavía no empezó no se presenta como no tener experiencia cargada', () => {
    showReport(computed({ experience: { months: 0, uncountedJobs: 0, notStartedJobs: 1 } }));

    expect(row('Años de experiencia')).toHaveTextContent('Hay un puesto que todavía no empezó y no se suma.');
    expect(row('Años de experiencia')).not.toHaveTextContent('Las pasantías también cuentan');
    expect(screen.queryByRole('heading', { name: 'Brechas de más de 6 meses' })).not.toBeInTheDocument();
  });

  it('del formato de las fechas dice solo lo que hace el template', () => {
    showReport({ ...analysis, parsing: { checks: [{ check: 'date_format', status: 'guaranteed', findings: [] }] } });

    expect(row('Formato de las fechas')).toHaveTextContent(
      'El rango va en un solo renglón, y el mes se abrevia siempre igual.',
    );
    expect(row('Formato de las fechas')).not.toHaveTextContent('Todas');
  });

  it('sin experiencia muestra cero años, sin brechas ni marca de problema', () => {
    showReport(computed({ experience: { months: 0, uncountedJobs: 0, notStartedJobs: 0 } }));

    const experience = row('Años de experiencia');
    expect(experience).toHaveTextContent('0 años');
    expect(experience).toHaveTextContent('Las pasantías también cuentan');
    expect(experience).not.toHaveTextContent(/Para (corregir|revisar)/);
    expect(screen.queryByRole('heading', { name: 'Brechas de más de 6 meses' })).not.toBeInTheDocument();
  });

  it('con puestos que no se suman, los años son un mínimo', () => {
    showReport(computed({ experience: { months: 12, uncountedJobs: 1, notStartedJobs: 0 } }));
    expect(row('Años de experiencia')).toHaveTextContent('Al menos 1 año');
    cleanup();

    showReport(computed({ experience: { months: 12, uncountedJobs: 0, notStartedJobs: 0 } }));
    expect(row('Años de experiencia')).not.toHaveTextContent('Al menos');
  });

  it('con todas las fechas incompletas no dice cero años', () => {
    showReport(computed({ experience: { months: 0, uncountedJobs: 2, notStartedJobs: 0 } }));

    expect(row('Años de experiencia')).toHaveTextContent('Sin calcular. Hay 2 puestos que no se suman');
    expect(row('Años de experiencia')).not.toHaveTextContent('0 años');
    expect(row('Brechas de más de 6 meses')).toHaveTextContent('Completá las que faltan para confirmarlo.');
  });

  it('si el CV cambió, no pide completar fechas de un puesto que quizás ya no está', () => {
    const uncounted = computed({ experience: { months: 0, uncountedJobs: 1, notStartedJobs: 0 } });
    showReport({ ...uncounted, cvChanged: true });

    expect(row('Brechas de más de 6 meses')).toHaveTextContent('No se veían con las fechas que había.');
    expect(row('Brechas de más de 6 meses')).not.toHaveTextContent('Completá');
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
  it('lo que está bien dice solo lo que se comprobó', () => {
    expect(CHECK_TEXTS.contact.met).toBe('Están los dos, con un formato válido.');
    expect(CHECK_TEXTS.no_references.met).toBe('No encontramos referencias en el CV.');
  });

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

  it.each([
    ['contact.email', null, 'Contacto, email'],
    ['contact.phone', null, 'Contacto, teléfono'],
    ['contact.links.1.url', null, 'Contacto, link 2'],
    ['contact.links.1.label', null, 'Contacto, link 2, nombre'],
    ['summary.text', null, 'Resumen'],
    ['experience.0.bullets.1.text', 'Tester · Nubix', 'Experiencia: Tester · Nubix, bullet 2'],
    ['experience.0.dates', 'Tester · Nubix', 'Experiencia: Tester · Nubix, fechas'],
    ['experience.2.role', null, 'Experiencia 3, título del puesto'],
    ['projects.0.url', 'Turnos', 'Proyectos: Turnos, link'],
    ['projects.0.technologies.3', 'Turnos', 'Proyectos: Turnos, tecnologías'],
    ['skills.0.skills.2.name', 'Lenguajes', 'Skills: Lenguajes, skill 3'],
    ['customSections.1.title', null, 'Sección sin título (2), título'],
    ['customSections.1.items.2.subtitle', 'Charlas', 'Sección: Charlas, elemento 3, organización, evento o medio'],
    ['customSections.1.items.0.bullets.1.text', 'Charlas', 'Sección: Charlas, elemento 1, bullet 2'],
  ])('el link a %s dice qué campo abre', (field, name, text) => {
    expect(fieldLinkText({ field: `content.${field}`, elementId: null, name })).toBe(text);
  });

  const TITLES = 'como «Voluntariado» o «Publicaciones»';
  it.each([
    ['email_missing', 'contact.email', 'Falta el email. Agregalo en los datos de contacto.'],
    ['email_invalid', 'contact.email', 'El email no tiene un formato válido. Revisá que esté completo.'],
    ['email_repeated', 'contact.headline', 'Hay un email fuera de su campo. Dejá uno solo, en el campo Email.'],
    ['phone_missing', 'contact.phone', 'Falta el teléfono. Agregalo en los datos de contacto.'],
    ['phone_invalid', 'contact.phone', 'El teléfono no tiene un formato válido. Revisá que esté completo.'],
    ['phone_repeated', 'contact.location', 'Hay un teléfono fuera de su campo. Dejá uno solo, en el campo Teléfono.'],
    ['phone_repeated', 'contact.phone', 'Hay más de un teléfono en el campo. Dejá uno solo, en el campo Teléfono.'],
    [
      'section_title_missing',
      'customSections.0.title',
      `Una sección no tiene título, y así no sale en el CV. Ponele uno habitual, ${TITLES}.`,
    ],
    [
      'section_title_combined',
      'customSections.0.title',
      'El título junta más de un tema. Separá cada tema en su propia sección.',
    ],
    [
      'section_title_unusual',
      'customSections.0.title',
      `El título de la sección no es habitual. Cambialo por uno que lo sea, ${TITLES}.`,
    ],
    ['role_missing', 'experience.0.role', 'Falta el título del puesto. Completalo con el nombre del cargo.'],
    [
      'company_missing',
      'experience.0.company',
      'Falta la empresa. Completala con el nombre de la empresa u organización.',
    ],
    ['start_missing', 'experience.0.dates.start', 'Falta la fecha de inicio. Completala con mes y año.'],
    [
      'end_missing',
      'experience.0.dates.end',
      'Falta la fecha de fin. Completala con mes y año. Si seguís ahí, marcá «Trabajo actual».',
    ],
    ['month_missing', 'experience.0.dates.start', 'La fecha de inicio tiene solo el año. Agregale el mes.'],
    ['month_missing', 'experience.0.dates.end', 'La fecha de fin tiene solo el año. Agregale el mes.'],
    ['date_invalid', 'experience.0.dates.start', 'La fecha de inicio no es posible. Revisá el año.'],
    ['date_invalid', 'experience.0.dates.end', 'La fecha de fin no es posible. Revisá el año.'],
    ['dates_inverted', 'experience.0.dates', 'La fecha de fin es anterior a la de inicio. Revisá las dos fechas.'],
    [
      'current_not_started',
      'experience.0.dates.start',
      'Está marcado como trabajo actual y empieza en el futuro. Revisá la fecha de inicio, o desmarcá «Trabajo actual».',
    ],
    [
      'odd_characters',
      'summary.text',
      'Hay caracteres que no todos los programas reconocen: «🚀». Borralos o reemplazalos por palabras.',
    ],
    ['spaced_letters', 'summary.text', 'Hay letras separadas por espacios: «🚀». Escribí la palabra sin espacios.'],
    ['references', 'customSections.0.title', 'El CV ofrece o incluye referencias. Borralas: un CV no las necesita.'],
  ] as [Finding['code'], string, string][])('%s en %s dice qué está mal y qué hacer', (code, field, text) => {
    const { problem, fix } = findingText({ ...endMissing, code, field: `content.${field}`, excerpt: '🚀' });
    expect(`${problem} ${fix}`).toBe(text);
  });
});

describe('Volver a analizar', () => {
  const OLDER = '2026-12-23T13:05:00.000Z';
  const NEWER = '2026-12-24T14:00:00.000Z';

  const page = (createdAt: string, action: FormAction<Analysis> = noAction) => (
    <main>
      <h1>Análisis de Backend junior</h1>
      <AnalysisUpdated key={createdAt} createdAt={createdAt} />
      {reanalyzeButton(action, { ...analysis, createdAt })}
    </main>
  );
  const announcement = () => within(screen.getByRole('main')).getByRole('status');
  const reanalyze = () => userEvent.click(screen.getByRole('button', { name: 'Volver a analizar' }));

  /** Una acción que sigue en curso hasta llamar a `finish`. */
  function pendingAction() {
    let finish = () => {};
    const pending = new Promise<void>((resolve) => (finish = resolve));
    const action: FormAction<Analysis> = () => pending.then(() => ({ ok: true, data: analysis }));
    return { action, finish: () => act(async () => finish()) };
  }

  async function expectNotAnnounced() {
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(announcement()).toBeEmptyDOMElement();
    expect(screen.getByRole('heading', { level: 1 })).not.toHaveFocus();
  }

  it('en el análisis nuevo lo anuncia y lleva el foco al título', async () => {
    // La página nueva llega antes de que termine la acción, como con `redirect()`.
    const { action, finish } = pendingAction();
    const { rerender } = render(page(analysis.createdAt, action));
    expect(announcement()).toBeEmptyDOMElement();
    await reanalyze();

    rerender(page(NEWER));

    await waitFor(() => expect(announcement()).toHaveTextContent('Análisis actualizado.'));
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
    await finish();
  });

  it('también si la página nueva llega después de la redirección', async () => {
    const { unmount } = render(
      <RedirectBoundary>{reanalyzeButton(async () => redirect('/analyses/new'))}</RedirectBoundary>,
    );
    await reanalyze();
    expect(await screen.findByText('Redirigiendo')).toBeInTheDocument();
    unmount();

    render(page(NEWER));

    await waitFor(() => expect(announcement()).toHaveTextContent('Análisis actualizado.'));
  });

  it.each([
    ['devuelve un error', async () => failure(new TypeError('sin conexión'))],
    [
      'tira un error',
      async () => {
        throw new TypeError('sin conexión');
      },
    ],
  ])('si la acción %s no anuncia nada, tampoco al abrir después otro análisis', async (_, action) => {
    const { unmount } = render(reanalyzeButton(action));
    await reanalyze();
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    unmount();

    render(page(NEWER));
    await expectNotAnnounced();
  });

  it('si se abre uno anterior antes de que termine, no lo anuncia, y tampoco el que se abra después', async () => {
    const { action, finish } = pendingAction();
    const { rerender } = render(page(analysis.createdAt, action));
    await reanalyze();

    rerender(page(OLDER));
    await expectNotAnnounced();
    rerender(page(NEWER));
    await expectNotAnnounced();
    await finish();
  });

  it('con la fecha del dispositivo mal, dice qué corregir', async () => {
    render(page(analysis.createdAt, async () => failure(new ApiError(400, WRONG_TODAY))));

    await reanalyze();

    expect(await screen.findByRole('alert')).toHaveTextContent(WRONG_CLOCK);
  });
});

/** Lo que hace Next con el error de `redirect()`: lo ataja y cambia de página. */
class RedirectBoundary extends Component<{ children: ReactNode }, { redirecting: boolean }> {
  override state = { redirecting: false };
  static getDerivedStateFromError = () => ({ redirecting: true });
  override render = () => (this.state.redirecting ? 'Redirigiendo' : this.props.children);
}
