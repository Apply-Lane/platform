import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { JobPosting, JobPostingExtraction, LlmProvider } from '@/api/client';
import { ApiError, type ProblemCode } from '@/api/problem';
import { failure, type ActionResult, type FormAction } from '@/api/result';
import { CreateJobPostingForm } from './create-job-posting-form';

vi.mock('next/navigation', async (original) => ({ ...(await original<object>()), useRouter: () => ({}) }));

const POSTING = 'Nubix Pagos busca Backend junior en Córdoba. Publicada hace 3 días.';
const FOUND: JobPostingExtraction = {
  company: 'Nubix Pagos',
  role: 'Backend junior',
  location: 'Córdoba',
  publishedOn: '2026-12-01',
  publishedOnEstimatedFrom: null,
};

interface Sent {
  body: { text: string; today: string };
  signal: AbortSignal;
  reply: (result: ActionResult<JobPostingExtraction>) => Promise<void>;
  fail: (error: Error) => Promise<void>;
}

/** Los pedidos de extracción, que quedan pendientes hasta que el test los contesta. */
let requests: Sent[];

beforeEach(() => {
  requests = [];
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'], shouldAdvanceTime: true });
  vi.stubGlobal('fetch', (url: string, { body, signal }: RequestInit) => {
    expect(url).toBe('/job-postings/extraction');
    return new Promise<Response>((resolve, reject) => {
      signal!.addEventListener('abort', () => reject(new DOMException('Cortado', 'AbortError')));
      requests.push({
        body: JSON.parse(String(body)),
        signal: signal!,
        reply: (result) => act(async () => resolve(Response.json(result))),
        fail: (error) => act(async () => reject(error)),
      });
    });
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const never: FormAction<JobPosting> = () => new Promise(() => {});
const problem = (code: ProblemCode) =>
  failure(new ApiError(502, { status: 502, code, title: 'Falló', detail: 'Falló' }));

function renderForm({
  provider = 'anthropic',
  action = never,
}: { provider?: LlmProvider | null; action?: FormAction<JobPosting> } = {}) {
  return render(<CreateJobPostingForm action={action} provider={provider} />);
}

const company = () => screen.getByLabelText('Empresa');
const role = () => screen.getByLabelText('Puesto');
const location = () => screen.getByLabelText(/^Lugar/);
const publishedOn = () => screen.getByLabelText(/^Publicada el/);
const text = () => screen.getByLabelText('Texto de la oferta');
const complete = () => screen.getByRole('button', { name: 'Completar datos con Claude' });

/** Pasa la espera que junta varios pegados seguidos en una llamada. */
const settle = () => act(() => vi.advanceTimersByTimeAsync(500));

/** Reemplaza todo el texto. */
async function paste(value = POSTING) {
  await userEvent.click(text());
  await userEvent.keyboard('{Control>}a{/Control}');
  await userEvent.paste(value);
  await settle();
}

/** Lo suma al final. */
async function pasteAtTheEnd(value: string) {
  const area = text() as HTMLTextAreaElement;
  await userEvent.type(area, '{End}', { initialSelectionStart: area.value.length });
  await userEvent.paste(value);
}

describe('Completar los datos al pegar una oferta', () => {
  it('avisa que está completando, llena los campos y los marca', async () => {
    renderForm();

    await paste();
    expect(screen.getByRole('status')).toHaveTextContent('Completando con Claude');
    expect(company()).toBeEnabled();
    expect(requests[0]!.body.text).toBe(POSTING);
    await requests[0]!.reply({ ok: true, data: FOUND });

    expect(company()).toHaveValue('Nubix Pagos');
    expect(role()).toHaveValue('Backend junior');
    expect(location()).toHaveValue('Córdoba');
    expect(publishedOn()).toHaveValue('2026-12-01');
    for (const field of [company(), role(), location(), publishedOn()]) {
      expect(field).toHaveAccessibleDescription('completado');
    }
    expect(screen.getByRole('status')).toHaveTextContent(
      'Claude completó: empresa, puesto, lugar y fecha de publicación.',
    );
  });

  it('manda el día del usuario, no el de UTC', async () => {
    vi.useFakeTimers({
      toFake: ['Date', 'setTimeout', 'clearTimeout'],
      shouldAdvanceTime: true,
      now: new Date('2026-12-24T01:30:00Z'),
    });
    renderForm();

    await paste();

    expect(requests[0]!.body.today).toBe('2026-12-23');
  });

  it('lo que la oferta no dice queda vacío, sin marca, y se avisa', async () => {
    renderForm();

    await paste();
    await requests[0]!.reply({ ok: true, data: { ...FOUND, location: null, publishedOn: null } });

    expect(publishedOn()).toHaveValue('');
    expect(publishedOn()).not.toHaveAccessibleDescription();
    expect(screen.getByRole('status')).toHaveTextContent('No encontró: lugar y fecha de publicación.');
  });

  it('una fecha calculada se marca para revisar y dice de dónde salió', async () => {
    renderForm();

    await paste();
    await requests[0]!.reply({ ok: true, data: { ...FOUND, publishedOnEstimatedFrom: 'hace 3 días' } });

    expect(publishedOn()).toHaveAccessibleDescription('revisar La oferta dice «hace 3 días».');
  });

  it('la marca se va cuando el usuario edita el campo', async () => {
    renderForm();
    await paste();
    await requests[0]!.reply({ ok: true, data: FOUND });

    await userEvent.type(company(), ' SA');

    expect(company()).toHaveValue('Nubix Pagos SA');
    expect(company()).not.toHaveAccessibleDescription();
    expect(role()).toHaveAccessibleDescription('completado');
  });

  it('hasta hidratar, el botón no se puede tocar: no haría nada', () => {
    const page = document.createElement('div');
    page.innerHTML = renderToString(<CreateJobPostingForm action={never} provider="anthropic" />);

    expect(within(page).getByText('Completar datos con Claude')).toBeDisabled();
  });

  it('escribir a mano no llama al LLM', async () => {
    renderForm();

    await userEvent.type(text(), 'Nubix');

    expect(requests).toEqual([]);
  });

  it('el HTML que devuelva se ve como texto', async () => {
    renderForm();
    await paste();
    const markup = '<img src=x onerror=alert(1)>';

    await requests[0]!.reply({
      ok: true,
      data: { ...FOUND, company: markup, publishedOnEstimatedFrom: markup },
    });

    expect(company()).toHaveValue(markup);
    expect(screen.getByText(`La oferta dice «${markup}».`)).toBeInTheDocument();
    expect(document.querySelector('img')).toBeNull();
  });
});

describe('Lo que escribió el usuario', () => {
  it('no se pisa si ya estaba escrito, ni si se escribe mientras la extracción sigue', async () => {
    renderForm();
    await userEvent.type(role(), 'Backend ssr');
    await paste();

    await userEvent.type(company(), 'Nubix');
    await requests[0]!.reply({ ok: true, data: FOUND });

    expect(role()).toHaveValue('Backend ssr');
    expect(company()).toHaveValue('Nubix');
    expect(location()).toHaveValue('Córdoba');
    expect(company()).not.toHaveAccessibleDescription();
    expect(screen.getByRole('status')).toHaveTextContent('Claude completó: lugar y fecha de publicación.');
  });

  it('un campo que vació mientras la extracción sigue queda vacío', async () => {
    renderForm();
    await paste();

    await userEvent.type(company(), 'N{Backspace}');
    await requests[0]!.reply({ ok: true, data: FOUND });

    expect(company()).toHaveValue('');
  });

  it('una fecha a medio escribir no se pisa', async () => {
    renderForm();
    await paste();
    // jsdom no tiene fechas a medias: en Chrome, `value` es '' y `badInput` avisa.
    Object.defineProperty(publishedOn(), 'validity', { value: { badInput: true } });

    await requests[0]!.reply({ ok: true, data: FOUND });

    expect(publishedOn()).toHaveValue('');
    expect(company()).toHaveValue('Nubix Pagos');
  });

  it('una fecha a medio escribir antes de pegar tampoco se borra', async () => {
    renderForm();
    Object.defineProperty(publishedOn(), 'validity', { value: { badInput: true } });
    const write = vi.spyOn(publishedOn() as HTMLInputElement, 'value', 'set');

    await paste();
    await requests[0]!.reply({ ok: true, data: FOUND });

    // En Chrome, asignar '' borra lo que se ve a medio escribir.
    expect(write).not.toHaveBeenCalled();
    expect(company()).toHaveValue('Nubix Pagos');
  });

  it('el campo que tiene el foco no se completa: se mezclaría con lo que se empieza a escribir', async () => {
    renderForm();
    await paste();
    await userEvent.click(company());

    await requests[0]!.reply({ ok: true, data: FOUND });
    await userEvent.keyboard('Mi empresa');

    expect(company()).toHaveValue('Mi empresa');
    expect(role()).toHaveValue('Backend junior');
    expect(screen.getByRole('status')).toHaveTextContent('Claude completó: puesto, lugar y fecha de publicación.');
  });

  it('si escribe todos los campos, el pedido se cancela', async () => {
    renderForm();
    await paste();

    await userEvent.type(company(), 'Nubix');
    await userEvent.type(role(), 'Backend');
    await userEvent.type(location(), 'Remoto');
    expect(requests[0]!.signal.aborted).toBe(false);
    fireEvent.change(publishedOn(), { target: { value: '2026-12-01' } });

    expect(requests[0]!.signal.aborted).toBe(true);
    expect(screen.getByRole('status')).not.toHaveTextContent('Completando');
  });

  it('con todo escrito a mano, pegar no llama al LLM', async () => {
    renderForm();
    await userEvent.type(company(), 'Nubix');
    await userEvent.type(role(), 'Backend');
    await userEvent.type(location(), 'Remoto');
    fireEvent.change(publishedOn(), { target: { value: '2026-12-01' } });

    await paste();

    expect(requests).toEqual([]);
  });
});

describe('Pegar otra oferta', () => {
  it('cancela la anterior y no deja sus datos', async () => {
    renderForm();
    await paste();
    await requests[0]!.reply({ ok: true, data: FOUND });
    await userEvent.type(role(), ' 2');

    await paste('Otra oferta');
    expect(company()).toHaveValue('');
    expect(role()).toHaveValue('Backend junior 2');

    await paste('Una tercera');
    expect(requests[1]!.signal.aborted).toBe(true);
    await requests[2]!.reply({ ok: true, data: { ...FOUND, company: 'Tercera SA', location: null } });

    expect(company()).toHaveValue('Tercera SA');
    expect(location()).toHaveValue('');
  });
});

describe('Cambiar el texto de la oferta', () => {
  /** `userEvent` no sabe deshacer. */
  const undo = (value: string) => fireEvent.input(text(), { target: { value }, inputType: 'historyUndo' });

  it('pegar un pedazo más completa lo que falta y deja lo que ya estaba', async () => {
    renderForm();
    await paste('Nubix Pagos busca Backend junior.');
    await requests[0]!.reply({ ok: true, data: { ...FOUND, location: null, publishedOn: null } });

    await pasteAtTheEnd(' En Córdoba.');
    expect(company()).toHaveValue('Nubix Pagos');
    await settle();
    await requests[1]!.reply({ ok: true, data: { ...FOUND, company: 'Otra', publishedOn: null } });

    expect(company()).toHaveValue('Nubix Pagos');
    expect(company()).toHaveAccessibleDescription('completado');
    expect(location()).toHaveValue('Córdoba');
  });

  it('si falla después de pegar un pedazo más, lo completado queda como estaba', async () => {
    renderForm();
    await paste();
    await requests[0]!.reply({ ok: true, data: { ...FOUND, location: null, publishedOnEstimatedFrom: 'hace 3 días' } });

    await pasteAtTheEnd(' Otro dato.');
    await settle();
    await requests[1]!.reply(problem('llm_unavailable'));

    expect(company()).toHaveValue('Nubix Pagos');
    expect(company()).toHaveAccessibleDescription('completado');
    expect(publishedOn()).toHaveAccessibleDescription('revisar La oferta dice «hace 3 días».');
  });

  it.each([
    ['falla', () => requests[1]!.reply(problem('llm_unavailable'))],
    ['se cancela al guardar', () => userEvent.click(screen.getByRole('button', { name: 'Guardar oferta' }))],
  ])('si volver a completar %s, los valores y las marcas de antes quedan', async (_, end) => {
    renderForm();
    await paste();
    await requests[0]!.reply({ ok: true, data: { ...FOUND, publishedOnEstimatedFrom: 'hace 3 días' } });
    await userEvent.click(complete());
    await settle();
    expect(screen.getByRole('status')).toHaveTextContent('Completando');

    await end();

    expect(company()).toHaveValue('Nubix Pagos');
    expect(company()).toHaveAccessibleDescription('completado');
    expect(publishedOn()).toHaveValue('2026-12-01');
    expect(publishedOn()).toHaveAccessibleDescription('revisar La oferta dice «hace 3 días».');
  });

  it('deshacer el pegado cancela y vuelve a lo de antes', async () => {
    renderForm();
    await paste();
    await requests[0]!.reply({ ok: true, data: FOUND });
    await paste('Otra oferta');
    expect(company()).toHaveValue('');

    undo(POSTING);

    expect(requests[1]!.signal.aborted).toBe(true);
    expect(company()).toHaveValue('Nubix Pagos');
    expect(company()).toHaveAccessibleDescription('completado');
    expect(screen.getByRole('status')).not.toHaveTextContent('Completando');
  });

  it.each([
    ['distinta', 'Tramontana Software busca QA en Montevideo.'],
    ['casi igual, de la misma empresa', POSTING.replace('Backend', 'QA')],
  ])('deshacer o rehacer con otra oferta %s ya completada no deja los datos de la otra', async (_, other) => {
    renderForm();
    await paste();
    await requests[0]!.reply({ ok: true, data: FOUND });
    await paste(other);
    await requests[1]!.reply({ ok: true, data: { ...FOUND, publishedOnEstimatedFrom: 'hace 3 días' } });
    await userEvent.type(location(), ' capital');

    undo(POSTING);

    for (const field of [company(), role(), publishedOn()]) {
      expect(field).toHaveValue('');
      expect(field).not.toHaveAccessibleDescription();
    }
    expect(location()).toHaveValue('Córdoba capital');
    expect(screen.getByRole('status')).toHaveTextContent('Al pegar la oferta, Claude completa estos datos.');

    await userEvent.click(complete());
    await settle();
    await requests[2]!.reply({ ok: true, data: FOUND });
    expect(company()).toHaveValue('Nubix Pagos');
    fireEvent.input(text(), { target: { value: other }, inputType: 'historyRedo' });
    expect(company()).toHaveValue('');
  });

  it('borrar todo el texto también vacía lo que completó Claude', async () => {
    renderForm();
    await paste();
    await requests[0]!.reply({ ok: true, data: FOUND });

    await userEvent.clear(text());

    expect(company()).toHaveValue('');
  });

  it('corregir el texto, o deshacer la corrección, deja lo que completó Claude', async () => {
    renderForm();
    await paste();
    await requests[0]!.reply({ ok: true, data: FOUND });

    await userEvent.type(text(), ' Más datos por mail.');
    undo(POSTING);
    undo(POSTING.replace('busca Backend', 'busca un Backend'));

    expect(company()).toHaveValue('Nubix Pagos');
    expect(company()).toHaveAccessibleDescription('completado');
  });

  it('deshacer enseguida ni siquiera llama al LLM', async () => {
    renderForm();
    await userEvent.click(text());
    await userEvent.paste(POSTING);

    undo('');
    await settle();

    expect(requests).toEqual([]);
    expect(company()).toHaveValue('');
  });

  it('si otra oferta falla, no vuelven los datos de la anterior', async () => {
    renderForm();
    await paste();
    await requests[0]!.reply({ ok: true, data: FOUND });

    await paste('Otra oferta');
    await requests[1]!.reply(problem('llm_unavailable'));

    expect(company()).toHaveValue('');
    expect(company()).not.toHaveAccessibleDescription();
  });

  it('varios pegados seguidos son una sola llamada, con todo el texto', async () => {
    renderForm();
    await userEvent.click(text());
    await userEvent.paste('Nubix Pagos');
    await act(() => vi.advanceTimersByTimeAsync(300));
    await userEvent.paste(' busca Backend');
    await act(() => vi.advanceTimersByTimeAsync(300));
    expect(requests).toEqual([]);
    expect(screen.getByRole('status')).toHaveTextContent('Completando con Claude');
    await settle();

    expect(requests.map(({ body }) => body.text)).toEqual(['Nubix Pagos busca Backend']);
  });
});

describe('Guardar o irse con la extracción pendiente', () => {
  it('se guarda enseguida lo que hay, y el pedido se cancela', async () => {
    const sent: FormData[] = [];
    renderForm({
      action: (form) => {
        sent.push(form);
        return never(form);
      },
    });
    await userEvent.type(company(), 'Nubix');
    await userEvent.type(role(), 'Backend');
    await paste();
    expect(requests[0]!.signal.aborted).toBe(false);

    await userEvent.click(screen.getByRole('button', { name: 'Guardar oferta' }));

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(Object.fromEntries(sent[0]!)).toMatchObject({ company: 'Nubix', role: 'Backend', text: POSTING });
    expect(requests[0]!.signal.aborted).toBe(true);
    expect(screen.getByRole('status')).not.toHaveTextContent('Completando');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('salir de la pantalla cancela el pedido', async () => {
    const { unmount } = renderForm();
    await paste();

    unmount();

    expect(requests[0]!.signal.aborted).toBe(true);
  });
});

describe('Cuando no se puede completar', () => {
  it('muestra el error real, los campos quedan para completar a mano y se puede reintentar', async () => {
    renderForm();
    await paste();

    await requests[0]!.reply(problem('llm_invalid_credentials'));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'No pudimos completar los datos. La clave no es válida. Revisá que esté completa y volvé a probar la conexión. Podés completarlos a mano y guardar igual.',
    );
    await userEvent.type(company(), 'Nubix');
    expect(screen.getByRole('button', { name: 'Guardar oferta' })).toBeEnabled();

    await userEvent.click(complete());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await settle();
    await requests[1]!.reply({ ok: true, data: FOUND });
    expect(company()).toHaveValue('Nubix');
    expect(role()).toHaveValue('Backend junior');
  });

  it('si no se llega a Apply Lane, también lo dice', async () => {
    renderForm();
    await paste();

    await requests[0]!.fail(new TypeError('Failed to fetch'));

    expect(screen.getByRole('alert')).toHaveTextContent('No se pudo conectar con Apply Lane.');
  });

  it('mientras completa, el botón conserva el foco y no repite el pedido', async () => {
    renderForm();
    await userEvent.type(text(), POSTING);
    await userEvent.click(complete());
    await settle();

    expect(complete()).toHaveFocus();
    expect(complete()).toHaveAttribute('aria-disabled', 'true');
    await userEvent.keyboard('{Enter}');
    await settle();

    expect(requests).toHaveLength(1);
    expect(requests[0]!.signal.aborted).toBe(false);
  });

  it('sin texto, «Completar» lleva al campo y no llama al LLM', async () => {
    renderForm();

    await userEvent.click(complete());

    expect(text()).toHaveFocus();
    expect(requests).toEqual([]);
  });

  it('sin LLM configurado avisa, lleva a la configuración y pegar no pide nada', async () => {
    renderForm({ provider: null });

    await paste();

    expect(screen.getByRole('button', { name: 'Completar datos con IA' })).toBeDisabled();
    expect(screen.getByRole('link', { name: 'Configurar LLM' })).toHaveAttribute('href', '/account/llm');
    expect(requests).toEqual([]);
    expect(screen.getByRole('button', { name: 'Guardar oferta' })).toBeEnabled();
  });
});
