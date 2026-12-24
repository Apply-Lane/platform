import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChatGptStatus, LlmCheck, LlmSettings, LlmStatus } from '@/api/client';
import { ApiError, type Problem } from '@/api/problem';
import { failure, type ActionResult, type FormAction } from '@/api/result';
import config from '../../next.config';
import { LlmButton } from './llm-button';
import { LlmPrivacy } from './llm-privacy';
import { LlmSettingsForm } from './llm-settings-form';
import { LlmSettingsPanel } from './llm-settings-panel';
import { LlmStatusLine } from './llm-status-line';
import { SavedLlmSettings } from './saved-llm-settings';

const KEY = 'sk-ant-test-0123456789-not-a-real-key-A1b2';
const checkedAt = '2026-12-20T15:00:00.000Z';
const models = [
  { id: 'claude-test-large', name: 'Claude Prueba Grande' },
  { id: 'claude-test-small', name: 'Claude Prueba Chico' },
];
const invalidKey: Problem = {
  status: 502,
  code: 'llm_invalid_credentials',
  title: 'Credencial rechazada',
  detail: 'El proveedor del LLM rechazó la API key.',
};
const settings: LlmSettings = {
  provider: 'anthropic',
  model: models[0]!,
  credentialType: 'api_key',
  apiKeyHint: 'A1b2',
  lastCheck: { checkedAt, problem: null },
};
const failing: LlmSettings = { ...settings, lastCheck: { checkedAt, problem: invalidKey } };

const notConnected: ChatGptStatus = {
  connected: false,
  waiting: false,
  newAccount: false,
  registered: false,
  models: [],
  lastModel: null,
  problem: null,
};

const works: LlmCheck = { checkedAt, problem: null, models };

function recorder<T>(...results: ActionResult<T>[]) {
  const sent: Record<string, FormDataEntryValue>[] = [];
  const action: FormAction<T> = async (form) => {
    sent.push(Object.fromEntries(form));
    return results.length > 1 ? results.shift()! : results[0]!;
  };
  return { action, sent };
}

const ok = <T,>(data: T): ActionResult<T> => ({ ok: true, data });

function renderForm({
  saved = null,
  check = recorder(ok(works)),
  save = recorder<LlmStatus>(ok({ settings })),
}: {
  saved?: LlmSettings | null;
  check?: ReturnType<typeof recorder<LlmCheck>>;
  save?: ReturnType<typeof recorder<LlmStatus>>;
} = {}) {
  render(<LlmSettingsForm settings={saved} checkAction={check.action} saveAction={save.action} />);
  return { check, save, user: userEvent.setup() };
}

const keyField = () => screen.getByLabelText('API key');
const modelField = () => screen.getByRole('combobox', { name: 'Modelo' });
const button = (name: string) => screen.getByRole('button', { name });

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
afterEach(cleanup);

describe('Formulario del LLM', () => {
  it('la primera vez se prueba la key, y con eso aparecen los modelos para elegir', async () => {
    const { check, save, user } = renderForm();
    expect(modelField()).toBeDisabled();
    expect(button('Guardar')).toBeDisabled();

    await user.type(keyField(), KEY);
    await user.click(button('Probar conexión'));

    expect(await screen.findByText('La conexión funciona. Elegí un modelo y guardá.')).toBeInTheDocument();
    expect(check.sent).toEqual([{ provider: 'anthropic', apiKey: KEY }]);

    await user.selectOptions(modelField(), 'Claude Prueba Chico');
    await user.click(button('Guardar'));

    expect(await screen.findByText('Configuración guardada. La conexión funciona.')).toBeInTheDocument();
    expect(save.sent).toEqual([{ provider: 'anthropic', apiKey: KEY, model: 'claude-test-small' }]);
  });

  it('después de guardar, la key no queda en el formulario', async () => {
    const { user } = renderForm({ saved: settings });

    await user.type(keyField(), KEY);
    await user.click(button('Guardar'));

    await screen.findByText('Configuración guardada. La conexión funciona.');
    expect(keyField()).toHaveValue('');
  });

  it('«Probar conexión» usa lo que está en el formulario y muestra que está probando', async () => {
    let finish: (result: ActionResult<LlmCheck>) => void = () => {};
    const sent: FormData[] = [];
    const save = recorder<LlmStatus>(ok({ settings }));
    render(
      <LlmSettingsForm
        settings={settings}
        checkAction={(form) => {
          sent.push(form);
          return new Promise((resolve) => (finish = resolve));
        }}
        saveAction={save.action}
      />,
    );

    await userEvent.click(button('Probar conexión'));

    for (const name of ['Probando conexión', 'Guardar']) {
      expect(button(name)).toHaveAttribute('aria-disabled', 'true');
      // Deshabilitado perdería el foco.
      expect(button(name)).toBeEnabled();
    }
    await userEvent.click(button('Guardar'));
    expect(save.sent).toEqual([]);
    expect(Object.fromEntries(sent[0]!)).toMatchObject({ model: 'claude-test-large' });

    finish(ok(works));
    expect(await screen.findByText('La conexión funciona.')).toBeInTheDocument();
    expect(button('Probar conexión')).toBeEnabled();
  });

  it('muestra qué falló, y conserva lo escrito', async () => {
    const { user } = renderForm({ check: recorder(ok({ checkedAt, problem: invalidKey, models: [] })) });

    await user.type(keyField(), KEY);
    await user.click(button('Probar conexión'));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'La clave no es válida. Revisá que esté completa y volvé a probar la conexión.',
    );
    expect(keyField()).toHaveValue(KEY);
  });

  it('si guarda una configuración que no anda, lo dice', async () => {
    const { user } = renderForm({ saved: settings, save: recorder<LlmStatus>(ok({ settings: failing })) });

    await user.type(keyField(), KEY);
    await user.click(button('Guardar'));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Configuración guardada, pero la prueba falló. La clave no es válida.',
    );
  });

  it('el error de un campo sale en ese campo', async () => {
    const required: Problem = {
      status: 400,
      code: 'validation_failed',
      title: 'Datos inválidos',
      detail: 'Falta la API key.',
      errors: [{ field: 'apiKey', code: 'required', detail: 'Falta este campo.' }],
    };
    const { user } = renderForm({ check: recorder<LlmCheck>(failure(new ApiError(400, required))) });

    await user.click(button('Probar conexión'));

    await screen.findByText('Completá este campo.');
    expect(keyField()).toHaveAccessibleDescription(/Completá este campo\./);
  });

  it('con una key guardada muestra solo cómo termina', () => {
    renderForm({ saved: settings });

    expect(keyField()).toHaveValue('');
    expect(keyField()).toHaveAttribute('type', 'password');
    expect(keyField()).toHaveAccessibleDescription(/termina en A1b2/);
    expect(modelField()).toHaveDisplayValue('Claude Prueba Grande');
  });

  it('hasta hidratar no se puede enviar: el envío nativo pondría la key en la URL', () => {
    const html = renderToString(
      <LlmSettingsForm
        settings={settings}
        checkAction={recorder(ok(works)).action}
        saveAction={recorder<LlmStatus>(ok({ settings })).action}
      />,
    );
    const page = document.createElement('div');
    page.innerHTML = html;

    expect(page.querySelector('form')).toHaveAttribute('method', 'post');
    for (const each of within(page).getAllByRole('button')) expect(each).toBeDisabled();
  });

  it('en desarrollo, Next no imprime los argumentos de las acciones', () => {
    expect(config.logging).toMatchObject({ serverFunctions: false });
  });
});

describe('Configuración guardada', () => {
  const renderSaved = (saved: LlmSettings) =>
    render(
      <SavedLlmSettings
        settings={saved}
        deleteAction={vi.fn()}
        onDeleted={vi.fn()}
        disconnectAction={vi.fn()}
        onDisconnected={vi.fn()}
        waitingForLogin={false}
      />,
    );

  it('muestra el modelo, la key enmascarada y la última prueba con su fecha', () => {
    renderSaved(settings);

    expect(screen.getByText('Claude Prueba Grande')).toBeInTheDocument();
    expect(screen.getByText('••••A1b2')).toBeInTheDocument();
    expect(screen.getByText(/La conexión funcionó el/)).toHaveTextContent('20 de diciembre de 2026');
  });

  it('si la última prueba falló, dice por qué', () => {
    renderSaved(failing);

    const lastCheck = screen.getByText(/La prueba del/);
    expect(lastCheck).toContainElement(screen.getByText('20 de diciembre de 2026'));
    expect(lastCheck).toHaveTextContent(/falló\. La clave no es válida/);
  });
});

describe('Borrar la configuración', () => {
  /** Como la página: al borrarla, el servidor vuelve a mandar la pantalla sin configuración. */
  function Page({ remove }: { remove: FormAction<unknown> }) {
    const [saved, setSaved] = useState<LlmSettings | null>(settings);
    return (
      <LlmSettingsPanel
        settings={saved}
        chatGpt={notConnected}
        actions={{
          check: recorder(ok(works)).action,
          save: recorder<LlmStatus>(ok({ settings })).action,
          cancelLogin: vi.fn(),
          disconnect: vi.fn(),
          remove: async (form) => {
            const result = await remove(form);
            if (result.ok) setSaved(null);
            return result;
          },
        }}
      />
    );
  }

  async function confirmDelete(user: ReturnType<typeof userEvent.setup>, remove?: { sent: unknown[] }) {
    await user.click(button('Borrar configuración'));
    const dialog = screen.getByRole('dialog', { name: '¿Borrar la configuración del LLM?' });
    if (remove) expect(remove.sent).toHaveLength(0);
    await user.click(within(dialog).getByRole('button', { name: 'Borrar configuración' }));
  }

  it('pide confirmación, y después anuncia el resultado y lleva el foco al formulario', async () => {
    const remove = recorder<unknown>(ok(undefined));
    const user = userEvent.setup();
    render(<Page remove={remove.action} />);

    await confirmDelete(user, remove);

    expect(await screen.findByRole('heading', { name: 'Usar una API key de Claude' })).toHaveFocus();
    expect(screen.getByRole('status')).toHaveTextContent('Configuración borrada.');
    expect(remove.sent).toHaveLength(1);
  });

  it('no deja en el campo una key escrita sin guardar', async () => {
    const user = userEvent.setup();
    render(<Page remove={recorder<unknown>(ok(undefined)).action} />);
    await user.type(keyField(), KEY);

    await confirmDelete(user);

    await screen.findByRole('heading', { name: 'Usar una API key de Claude' });
    expect(keyField()).toHaveValue('');
    expect(modelField()).toBeDisabled();
  });

  it('si falla, lo dice en el diálogo', async () => {
    const user = userEvent.setup();
    render(<Page remove={recorder<unknown>(failure(new Error('sin red'))).action} />);

    await confirmDelete(user);

    expect(await within(screen.getByRole('dialog')).findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'LLM configurado' })).toBeInTheDocument();
  });

  it('si nadie contesta, vence y se puede salir', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      render(<Page remove={() => new Promise(() => {})} />);
      await userEvent.click(screen.getByRole('button', { name: 'Borrar configuración' }));
      const dialog = screen.getByRole('dialog');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Borrar configuración' }));

      await act(() => vi.advanceTimersByTimeAsync(30_000));

      expect(within(dialog).getByRole('alert')).toHaveTextContent('Apply Lane tardó demasiado en responder.');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('Qué se le envía al proveedor', () => {
  it('dice solo lo que se envía hoy: la key, y el texto de la oferta al completarla', () => {
    render(<LlmPrivacy settings={settings} />);

    const text = screen.getByRole('region', { name: 'Qué se le envía a Claude' });
    expect(text).toHaveTextContent(/Al probar la conexión o guardar/);
    expect(text).toHaveTextContent(/cifrada/);
    expect(text).toHaveTextContent(/Al pegar una oferta o tocar «Completar datos con Claude», el texto de la oferta/);
    expect(text).not.toHaveTextContent(/CV|opinión|IA/);
  });
});

describe('Estado del LLM en la sidebar', () => {
  it.each([
    ['sin configurar', null, 'LLM sin configurar'],
    ['funcionando', settings, 'Claude Prueba GrandeProbado el 20 dic 2026'],
    ['con la última prueba fallida', failing, 'Claude Prueba GrandeFalló el 20 dic 2026'],
    [
      'con un modelo cuyo nombre no dice el proveedor',
      { ...settings, model: { id: 'x-1', name: 'x-1' } },
      'Claude · x-1Probado el 20 dic 2026',
    ],
  ])('%s', (_, value, text) => {
    const { container } = render(<LlmStatusLine settings={value} />);
    container.querySelectorAll('script').forEach((script) => script.remove());

    expect(container).toHaveTextContent(text);
  });
});

describe('Una acción que usa el LLM', () => {
  it('sin configurar se ve deshabilitada, con un link a la configuración', () => {
    render(<LlmButton configured={false}>Analizar oferta</LlmButton>);

    expect(button('Analizar oferta')).toBeDisabled();
    expect(button('Analizar oferta')).toHaveAccessibleDescription(/No hay un LLM configurado/);
    expect(screen.getByRole('link', { name: 'Configurar LLM' })).toHaveAttribute('href', '/account/llm');
  });

  it('configurado es un botón común', async () => {
    const onClick = vi.fn();
    render(
      <LlmButton configured onClick={onClick}>
        Analizar oferta
      </LlmButton>,
    );

    await userEvent.click(button('Analizar oferta'));

    expect(onClick).toHaveBeenCalledOnce();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
