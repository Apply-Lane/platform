import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChatGptStatus, LlmSettings, SavedLlmSettings } from '@/api/client';
import { ApiError, type Problem, type ProblemCode } from '@/api/problem';
import { failure, type ActionResult } from '@/api/result';
import { ExtractionStatus } from '@/job-posting/extraction-status';
import { LlmPrivacy } from './llm-privacy';
import { LlmSettingsPanel, type LlmActions } from './llm-settings-panel';
import { LlmStatusLine } from './llm-status-line';

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock('next/navigation', async (original) => ({ ...(await original<object>()), useRouter: () => ({ refresh }) }));

const checkedAt = '2026-12-24T15:00:00.000Z';
const models = [
  { id: 'gpt-test-large', name: 'GPT Prueba Grande' },
  { id: 'gpt-test-small', name: 'GPT Prueba Chico' },
];
const none: ChatGptStatus = {
  connected: false,
  waiting: false,
  newAccount: false,
  registered: false,
  models: [],
  lastModel: null,
  problem: null,
};
const connected: ChatGptStatus = { ...none, connected: true, registered: true, models };
const withPlan: LlmSettings = {
  provider: 'openai',
  model: models[0]!,
  credentialType: 'chatgpt_plan',
  apiKeyHint: null,
  lastCheck: { checkedAt, problem: null },
};
const withKey: LlmSettings = {
  provider: 'anthropic',
  model: { id: 'claude-test-large', name: 'Claude Prueba Grande' },
  credentialType: 'api_key',
  apiKeyHint: 'A1b2',
  lastCheck: { checkedAt, problem: null },
};
const problem = (code: ProblemCode): Problem => ({ status: 502, code, title: '', detail: '' });
const failing = (code: ProblemCode): LlmSettings => ({ ...withPlan, lastCheck: { checkedAt, problem: problem(code) } });
const ok = <T,>(data: T): ActionResult<T> => ({ ok: true, data });

const actions = {
  check: vi.fn<LlmActions['check']>(async () => ok({ checkedAt, problem: null, models })),
  save: vi.fn<LlmActions['save']>(async () => ok<SavedLlmSettings>({ settings: withPlan })),
  remove: vi.fn<LlmActions['remove']>(async () => ok(undefined)),
  cancelLogin: vi.fn<LlmActions['cancelLogin']>(async () => ok(undefined)),
  disconnect: vi.fn<LlmActions['disconnect']>(async () => ok({ revoked: true })),
};

function show(settings: LlmSettings | null, chatGpt: ChatGptStatus, login?: string) {
  const panel = (saved: LlmSettings | null, status: ChatGptStatus) => (
    <LlmSettingsPanel settings={saved} chatGpt={status} login={login} actions={actions} />
  );
  const { rerender } = render(panel(settings, chatGpt));
  return {
    user: userEvent.setup(),
    /** Como la página cuando el servidor la vuelve a mandar. */
    update: (saved: LlmSettings | null, status: ChatGptStatus) => rerender(panel(saved, status)),
  };
}

const button = (name: string) => screen.getByRole('button', { name });
const noButton = (name: string) => expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
const model = () => screen.getByRole('combobox', { name: 'Modelo de ChatGPT' });
const sentBy = (name: string) => Object.fromEntries(new FormData(button(name).closest('form')!));
const primaryButtons = () =>
  [...screen.getAllByRole('button'), ...screen.queryAllByRole('link')]
    .filter(({ className }) => className.split(' ').includes('bg-action-primary'))
    .map(({ textContent }) => textContent);

beforeEach(() => {
  // jsdom no implementa los diálogos modales.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.useRealTimers();
  window.history.replaceState(null, '', '/');
});

describe('Sin un LLM configurado', () => {
  it('ofrece las dos formas de conectar, con el plan de ChatGPT primero, y avisa que se usa el plan', () => {
    show(null, none);

    const titles = screen.getAllByRole('heading').map(({ textContent }) => textContent);
    expect(titles).toEqual(['Usar tu plan de ChatGPT', 'Usar una API key de Claude']);
    expect(screen.getByRole('region', { name: 'Usar tu plan de ChatGPT' })).toHaveTextContent(
      'cuenta para el límite de uso de ese plan',
    );
    expect(button('Continuar con ChatGPT')).toHaveClass('bg-action-primary');
    expect(button('Guardar')).not.toHaveClass('bg-action-primary');
    noButton('Usar otra cuenta de ChatGPT');
  });

  it('el botón envía un formulario a la app, que es la que sigue a ChatGPT', () => {
    show(null, none);

    const form = button('Continuar con ChatGPT').closest('form')!;
    expect(form).toHaveAttribute('method', 'post');
    expect(form).toHaveAttribute('action', '/account/llm/chatgpt/login');
    expect(sentBy('Continuar con ChatGPT')).toEqual({});
  });

  it('si ya se había entrado alguna vez, se puede elegir otra cuenta', () => {
    show(null, { ...none, registered: true });

    expect(sentBy('Usar otra cuenta de ChatGPT')).toEqual({ newAccount: 'true' });
  });
});

describe('Al volver de ChatGPT', () => {
  it.each([
    ['connected', /quedó conectado\. Elegí un modelo/],
    ['cancelled', /el inicio de sesión se canceló/],
    ['plan_not_shared', /sin darle permiso a Apply Lane para usar tu plan/],
    ['other_account', /una cuenta de ChatGPT distinta/],
    ['expired', /ya no sirve/],
    ['unavailable', /el servicio no respondió/],
    ['failed', /el inicio de sesión no es válido/],
    ['not_started', /No pudimos abrir el inicio de sesión/],
  ])('con «%s» dice qué pasó, y la URL queda limpia', (result, text) => {
    window.history.replaceState(null, '', `/account/llm?login=${result}`);

    show(null, result === 'connected' ? connected : none, result);

    expect(screen.getByText(text)).toHaveFocus();
    expect(window.location.search).toBe('');
  });

  it.each(['otra-cosa', 'constructor', ''])('un valor que no se conoce («%s») no dice nada', (result) => {
    show(null, none, result);

    expect(screen.getAllByRole('heading')[0]).toHaveTextContent('Usar tu plan de ChatGPT');
    expect(document.body).toHaveFocus();
  });
});

describe('Mientras se entra', () => {
  it('dice qué espera y se fija sola si ya terminó', async () => {
    vi.useFakeTimers();
    show(null, { ...none, waiting: true });

    expect(screen.getByText(/Esperando que termines de entrar/)).toHaveAttribute('role', 'status');
    noButton('Continuar con ChatGPT');
    await act(() => vi.advanceTimersByTimeAsync(3000));
    expect(refresh).toHaveBeenCalledOnce();
  });

  it('se puede volver a abrir, o cancelar', async () => {
    const { user, update } = show(null, { ...none, waiting: true });
    expect(button('Volver a abrir ChatGPT').closest('form')).toHaveAttribute('action', '/account/llm/chatgpt/login');

    await user.click(button('Cancelar'));

    expect(actions.cancelLogin).toHaveBeenCalledOnce();
    update(null, none);
    expect(button('Continuar con ChatGPT')).toBeInTheDocument();
    expect(await screen.findByText(/el inicio de sesión se canceló/)).toHaveFocus();
  });

  it('volver a abrir sigue con la otra cuenta, si era lo que se había pedido', () => {
    show(null, { ...none, waiting: true, newAccount: true });

    expect(sentBy('Volver a abrir ChatGPT')).toEqual({ newAccount: 'true' });
  });

  it('si se termina de entrar en otra pestaña, lo dice', () => {
    const { update } = show(null, { ...none, waiting: true });

    update(null, connected);

    expect(screen.getByText('ChatGPT quedó conectado. Elegí un modelo y guardalo.')).toHaveFocus();
  });

  it('si se cancela en otra pestaña, no dice que quedó conectado', () => {
    const { update } = show(withPlan, { ...connected, waiting: true });
    update(withPlan, connected);
    expect(screen.queryByText(/quedó conectado/)).not.toBeInTheDocument();
    cleanup();

    show(null, { ...none, waiting: true }).update(null, none);
    expect(screen.queryByText(/quedó conectado/)).not.toBeInTheDocument();
  });
});

describe('Con la cuenta conectada', () => {
  it('se elige un modelo del plan, se prueba y se guarda', async () => {
    const { user, update } = show(null, connected);
    expect(button('Guardar modelo')).toBeDisabled();

    await user.selectOptions(model(), 'GPT Prueba Grande');
    await user.click(
      within(screen.getByRole('form', { name: 'Elegir el modelo de ChatGPT' })).getByRole('button', {
        name: 'Probar conexión',
      }),
    );
    expect(await screen.findByText('La conexión funciona.')).toBeInTheDocument();
    expect(Object.fromEntries(actions.check.mock.calls[0]![0])).toEqual({
      provider: 'openai',
      model: 'gpt-test-large',
    });

    await user.click(button('Guardar modelo'));
    expect(Object.fromEntries(actions.save.mock.calls[0]![0])).toEqual({ provider: 'openai', model: 'gpt-test-large' });
    update(withPlan, connected);
    expect(await screen.findByText('Modelo guardado. La conexión funciona.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Cambiar el modelo' })).toBeInTheDocument();
  });

  it('vuelve con el último modelo elegido, si el plan lo sigue incluyendo', () => {
    show(null, { ...connected, lastModel: 'gpt-test-small' });
    expect(model()).toHaveDisplayValue('GPT Prueba Chico');
    cleanup();

    show(null, { ...connected, lastModel: 'gpt-test-retired' });
    expect(model()).toHaveDisplayValue('Elegí un modelo');
  });

  it('mientras no se elige un modelo, sigue lo que había: Claude no se pierde', () => {
    show(withKey, connected, 'connected');

    expect(screen.getByRole('region', { name: 'LLM configurado' })).toHaveTextContent('Claude Prueba Grande');
    expect(screen.getByText('ChatGPT quedó conectado. Elegí un modelo y guardalo.')).toBeInTheDocument();
    expect(primaryButtons()).toEqual(['Guardar modelo']);
    expect(screen.getByText(/sigue con Claude; al guardar, la API key se borra/)).toBeInTheDocument();
  });

  it('si no se pudieron traer los modelos, dice por qué y se puede volver a probar', async () => {
    const { user, update } = show(null, { ...connected, models: [], problem: problem('llm_unavailable') });
    expect(screen.getByRole('alert')).toHaveTextContent('El proveedor está caído o sobrecargado.');
    expect(model()).toBeDisabled();

    await user.click(
      within(screen.getByRole('region', { name: /modelo de ChatGPT/ })).getByRole('button', {
        name: 'Probar conexión',
      }),
    );
    update(null, connected);

    expect(await screen.findByText('La conexión funciona. Elegí un modelo y guardá.')).toBeInTheDocument();
    expect(model()).toBeEnabled();
  });

  it('muestra que se usa el plan, con el link para administrar el uso', () => {
    show(withPlan, connected);

    const saved = screen.getByRole('region', { name: 'LLM configurado' });
    expect(saved).toHaveTextContent('ChatGPT · GPT Prueba Grande');
    expect(saved).toHaveTextContent('Usa tu plan de ChatGPT');
    expect(saved).toHaveTextContent('La conexión funcionó el 24 de diciembre de 2026');
    expect(within(saved).getByRole('link')).toHaveAttribute('href', 'https://chatgpt.com/settings/usage');
    expect(screen.getByText(/cierra esa sesión/)).toBeInTheDocument();
  });
});

describe('Si la sesión se venció sin que se vea', () => {
  const expired = { ...none, registered: true };
  const expiredError = failure(new ApiError(409, problem('llm_session_expired')));

  async function press(name: string, view: ReturnType<typeof show>, after: LlmSettings | null) {
    const form = within(screen.getByRole('region', { name: /modelo/ }));
    await view.user.click(form.getByRole('button', { name }));
    view.update(after, expired);
  }

  it.each([
    ['sin haber elegido un modelo', null, null],
    ['con el modelo en uso', withPlan, failing('llm_session_expired')],
  ])('%s, probar o guardar lo dice en lugar de «quedó conectado»', async (_, before, after) => {
    const ready = { ...connected, lastModel: 'gpt-test-large' };
    actions.check.mockResolvedValueOnce(ok({ checkedAt, problem: problem('llm_session_expired'), models: [] }));
    await press('Probar conexión', show(before, ready, 'connected'), after);
    expect(await screen.findByText(/Se cortó la conexión con ChatGPT/)).toHaveFocus();
    expect(screen.queryByText(/quedó conectado/)).not.toBeInTheDocument();
    cleanup();

    actions.save.mockResolvedValueOnce(expiredError);
    await press('Guardar modelo', show(before, ready, 'connected'), after);
    expect(await screen.findByText(/Se cortó la conexión con ChatGPT/)).toHaveFocus();
  });
});

describe('Si la cuenta entró pero su plan no se puede usar', () => {
  it.each([
    ['llm_plan_not_eligible', 'Usar otra cuenta de ChatGPT', { newAccount: 'true' }],
    ['llm_plan_permission_denied', 'Volver a conectar ChatGPT', {}],
    ['llm_session_expired', 'Volver a conectar ChatGPT', {}],
  ] as const)('con %s ofrece resolverlo ahí, y no pide elegir un modelo', (code, name, sent) => {
    show(null, { ...connected, models: [], problem: problem(code) }, 'connected');

    expect(screen.queryByText(/quedó conectado/)).not.toBeInTheDocument();
    expect(screen.getByText(/todavía no se puede usar tu plan/)).toHaveFocus();
    expect(primaryButtons()).toEqual([name]);
    expect(sentBy(name)).toEqual(sent);
    expect(button('Desconectar ChatGPT')).toBeInTheDocument();
  });

  it('con una API key en uso dice que sigue con Claude, y no que se borra', () => {
    show(withKey, { ...connected, problem: problem('llm_plan_not_eligible') });

    expect(screen.getByText(/no puede usar su plan\. Mientras tanto sigue con Claude\.$/)).toBeInTheDocument();
  });

  it('con el modelo ya elegido tampoco dice que quedó conectado', () => {
    show(failing('llm_plan_quota_exceeded'), connected, 'connected');

    expect(screen.queryByText(/quedó conectado/)).not.toBeInTheDocument();
    expect(screen.getByText(/todavía no se puede usar tu plan/)).toHaveFocus();
  });
});

describe('Si la otra conexión no anda', () => {
  const down = failure(new ApiError(503, problem('llm_unavailable')));

  it('guardar un modelo de ChatGPT dice que se sigue con la que había', async () => {
    actions.save.mockResolvedValueOnce(down);
    const { user } = show(withKey, { ...connected, lastModel: 'gpt-test-large' });

    await user.click(button('Guardar modelo'));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se guardó: sigue la conexión que había. El proveedor está caído o sobrecargado.',
    );
  });

  it('guardar una API key también', async () => {
    actions.save.mockResolvedValueOnce(down);
    const { user } = show(withPlan, connected);
    const form = within(screen.getByRole('form', { name: 'Usar una API key de Claude' }));
    await user.type(form.getByLabelText('API key'), 'sk-ant-test-0123456789');
    await user.click(form.getByRole('button', { name: 'Probar conexión' }));
    await user.selectOptions(await form.findByRole('combobox', { name: 'Modelo' }), 'gpt-test-large');
    await user.click(form.getByRole('button', { name: 'Guardar' }));

    expect(await form.findByRole('alert')).toHaveTextContent('No se guardó: sigue la conexión que había.');
  });
});

it('«Configuración borrada» no vuelve después de haber elegido ChatGPT', async () => {
  const { user, update } = show(withKey, connected);
  await user.click(button('Borrar configuración'));
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Borrar configuración' }));
  update(null, connected);
  await waitFor(() => expect(screen.getByRole('heading', { name: 'Usar una API key de Claude' })).toHaveFocus());

  await user.selectOptions(model(), 'GPT Prueba Grande');
  await user.click(button('Guardar modelo'));
  update(withPlan, connected);
  await screen.findByText(/Modelo guardado/);
  update(null, none);

  expect(screen.getByRole('heading', { name: 'Usar una API key de Claude' })).not.toHaveFocus();
});

describe('Desconectar', () => {
  async function disconnect({ user, update }: ReturnType<typeof show>) {
    await user.click(button('Desconectar ChatGPT'));
    const dialog = screen.getByRole('dialog', { name: '¿Desconectar ChatGPT?' });
    expect(actions.disconnect).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Desconectar ChatGPT' }));
    update(null, { ...none, registered: true });
  }

  it('pide confirmación y dice que se hizo', async () => {
    await disconnect(show(withPlan, connected));

    expect(await screen.findByText('Desconectaste ChatGPT de esta máquina.')).toHaveFocus();
    expect(button('Continuar con ChatGPT')).toBeInTheDocument();
  });

  it('si OpenAI no confirmó la baja, dice cómo terminarla', async () => {
    actions.disconnect.mockResolvedValueOnce(ok({ revoked: false }));

    await disconnect(show(withPlan, connected));

    expect(await screen.findByText(/quitá Apply Lane desde los ajustes de tu cuenta/)).toHaveFocus();
  });

  it('también si se cerró al guardar una API key', async () => {
    actions.save.mockResolvedValueOnce(ok({ settings: withKey, chatGptRevoked: false }));
    const { user } = show(withPlan, connected);

    await user.type(screen.getByLabelText('API key'), 'sk-ant-test-0123456789');
    await user.click(
      within(screen.getByRole('form', { name: 'Usar una API key de Claude' })).getByRole('button', {
        name: 'Probar conexión',
      }),
    );
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Modelo' }), 'gpt-test-large');
    await user.click(button('Guardar'));

    expect(await screen.findByText(/ya no usa tu plan de ChatGPT.*OpenAI no confirmó la baja/)).toBeInTheDocument();
  });
});

describe('Cuando el plan no se puede usar', () => {
  it('con la sesión vencida pide volver a conectar, y conserva el modelo', () => {
    show(failing('llm_session_expired'), { ...none, registered: true, lastModel: 'gpt-test-large' });

    const saved = screen.getByRole('region', { name: 'LLM configurado' });
    expect(saved).toHaveTextContent('GPT Prueba Grande');
    expect(saved).toHaveTextContent('Tu sesión de ChatGPT venció. Volvé a conectarla');
    expect(primaryButtons()).toEqual(['Volver a conectar ChatGPT']);
    expect(sentBy('Volver a conectar ChatGPT')).toEqual({});
    expect(sentBy('Usar otra cuenta de ChatGPT')).toEqual({ newAccount: 'true' });
  });

  it('mientras se vuelve a entrar, el botón para eso está una sola vez', () => {
    show(failing('llm_session_expired'), { ...none, registered: true, waiting: true });

    noButton('Volver a conectar ChatGPT');
    expect(primaryButtons()).toEqual(['Volver a abrir ChatGPT']);
  });

  it('con la cuota agotada, lo principal es ver el uso', () => {
    show(failing('llm_plan_quota_exceeded'), connected);

    expect(screen.getByText(/Llegaste al límite de uso de tu plan/)).toBeInTheDocument();
    expect(primaryButtons()).toEqual(['Administrar uso en ChatGPT']);
    expect(screen.getByText(/se va cuando un pedido sale bien/)).toBeInTheDocument();
  });

  it('guardar otro modelo con la cuota agotada no dice que la prueba falló', async () => {
    actions.save.mockResolvedValueOnce(ok({ settings: failing('llm_plan_quota_exceeded') }));
    const { user } = show(failing('llm_plan_quota_exceeded'), connected);

    await user.click(button('Guardar modelo'));

    expect(await screen.findByRole('alert')).toHaveTextContent(/^Modelo guardado\. Llegaste al límite/);
  });

  it('con un plan que no sirve no pide entrar de nuevo con la misma cuenta', () => {
    show(failing('llm_plan_not_eligible'), connected);

    expect(screen.getByText(/no se puede usar en Apply Lane/)).toBeInTheDocument();
    noButton('Volver a conectar ChatGPT');
    expect(primaryButtons()).toEqual(['Usar otra cuenta de ChatGPT']);
  });
});

it.each<[string, LlmSettings | null, ChatGptStatus]>([
  ['sin configurar', null, none],
  ['esperando', null, { ...none, waiting: true }],
  ['con la cuenta conectada y sin modelo', null, connected],
  ['con el plan', withPlan, connected],
  ['con el plan, volviendo a entrar', withPlan, { ...connected, waiting: true }],
  ['con una API key', withKey, none],
  ['con una API key y la cuenta conectada', withKey, connected],
  ['con el permiso rechazado', failing('llm_plan_permission_denied'), connected],
  ['con un plan que no sirve', failing('llm_plan_not_eligible'), connected],
  ['con un plan que no sirve, entrando con otra', failing('llm_plan_not_eligible'), { ...connected, waiting: true }],
  ['con una API key y un plan que no sirve', withKey, { ...connected, problem: problem('llm_plan_not_eligible') }],
])('hay un solo botón principal %s', (_, settings, chatGpt) => {
  show(settings, chatGpt);

  expect(primaryButtons()).toHaveLength(1);
});

it('los campos de los dos formularios no comparten `id`', () => {
  show(withKey, connected);

  const ids = [...document.querySelectorAll('[id]')].map(({ id }) => id);
  expect(new Set(ids).size).toBe(ids.length);
});

describe('Donde se usa el LLM', () => {
  const showFailure = (code: ProblemCode) =>
    render(
      <ExtractionStatus
        provider="openai"
        disabled={false}
        onStart={vi.fn()}
        extraction={{
          filling: [],
          completed: [],
          estimatedFrom: null,
          outcome: { type: 'failed', ...failureOf(code) },
        }}
      />,
    );
  const failureOf = (code: ProblemCode) => {
    const { message } = failure(new ApiError(502, problem(code))).error;
    return { message, code };
  };

  it.each([
    ['llm_session_expired', 'Volver a conectar ChatGPT', '/account/llm'],
    ['llm_plan_permission_denied', 'Volver a conectar ChatGPT', '/account/llm'],
    ['llm_plan_not_eligible', 'Cambiar la conexión', '/account/llm'],
    ['llm_plan_quota_exceeded', 'Administrar uso en ChatGPT', 'https://chatgpt.com/settings/usage'],
  ] as const)('con %s, «Completar datos» dice qué pasó y a dónde ir', (code, name, href) => {
    showFailure(code);

    expect(screen.getByRole('alert')).toHaveTextContent(/No pudimos completar los datos\..*Podés completarlos a mano/);
    expect(screen.getByRole('link', { name })).toHaveAttribute('href', href);
    // En esta pestaña se perdería lo que se escribió de la oferta.
    expect(screen.getByRole('link', { name })).toHaveAttribute('target', '_blank');
  });

  it('con otra falla no hay a dónde ir: se vuelve a intentar', () => {
    showFailure('llm_unavailable');

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('dice que usa el plan, ahí y en la sidebar', () => {
    render(
      <ExtractionStatus
        provider="openai"
        disabled={false}
        onStart={vi.fn()}
        extraction={{ filling: [], completed: [], estimatedFrom: null, outcome: null }}
      />,
    );
    expect(button('Completar datos con ChatGPT')).toBeInTheDocument();
    expect(screen.getByText('Al pegar la oferta, ChatGPT completa estos datos con tu plan.')).toBeInTheDocument();

    render(<LlmStatusLine settings={withPlan} />);
    expect(screen.getByText('ChatGPT · GPT Prueba Grande')).toBeInTheDocument();
  });
});

describe('Qué se le envía', () => {
  it('con el plan de ChatGPT habla del permiso y no de una API key', () => {
    render(<LlmPrivacy settings={withPlan} />);

    const text = screen.getByRole('region', { name: 'Qué se le envía a ChatGPT' });
    expect(text).toHaveTextContent(/Tu nombre y tu email no se guardan/);
    expect(text).toHaveTextContent(/«Completar datos con ChatGPT», el texto de la oferta/);
    expect(text).not.toHaveTextContent(/API key|Claude/);
  });

  it('antes de elegir, dice lo de cada uno', () => {
    render(<LlmPrivacy settings={null} />);

    const text = screen.getByRole('region', { name: 'Qué se le envía a cada proveedor' });
    expect(text).toHaveTextContent(/Al conectar ChatGPT/);
    expect(text).toHaveTextContent(/solo tu API key/);
    expect(text).toHaveTextContent(/tocar «Completar datos», el texto de la oferta/);
  });
});
