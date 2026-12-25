import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { loadConfig } from '../src/config/index.js';
import { LlmClient } from '../src/llm/index.js';
import { PrismaService } from '../src/prisma/index.js';
import { startAsNewAccount, type AccountApp } from './accounts.js';
import { apiError, model, startFakeAnthropic, type FakeAnthropic } from './fake-anthropic.js';
import { captureOutput } from './output.js';

const KEY = 'sk-ant-test-0123456789-not-a-real-key-A1b2';
const OTHER_KEY = 'sk-ant-test-9876543210-not-a-real-key-Z9y8';
const settings = { provider: 'anthropic', model: 'claude-test-large', apiKey: KEY };
const ISO = /^\d{4}-\d{2}-\d{2}T.*Z$/;

let provider: FakeAnthropic;
let secretsDir: string;
let account: AccountApp;

const start = (accountId?: string) =>
  startAsNewAccount(
    undefined,
    loadConfig({ ...process.env, ANTHROPIC_API_URL: provider.url, SECRETS_DIR: secretsDir }),
    { accountId },
  );
const api = (of: AccountApp = account) => request(of.app.getHttpServer());
const saved = async (of?: AccountApp) => (await api(of).get('/api/llm/settings').expect(200)).body.settings;
const save = (body: object = settings) => api().put('/api/llm/settings').send(body);
const check = (body: object) => api().post('/api/llm/check').send(body);

beforeEach(async () => {
  provider = await startFakeAnthropic();
  secretsDir = mkdtempSync(path.join(tmpdir(), 'apply-lane-secrets-'));
  account = await start();
});

afterEach(async () => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  await account.app.close();
  await provider.close();
  rmSync(secretsDir, { recursive: true, force: true });
});

describe('Configuración del LLM', () => {
  it('una cuenta nueva no tiene un LLM configurado', async () => {
    expect((await api().get('/api/llm/settings').expect(200)).body).toEqual({ settings: null });
  });

  it('al guardarla la prueba, y devuelve la key enmascarada', async () => {
    const { body } = await save().expect(200);

    expect(body).toEqual({
      settings: {
        provider: 'anthropic',
        model: { id: 'claude-test-large', name: 'Claude Prueba Grande' },
        apiKeyHint: 'A1b2',
        credentialType: 'api_key',
        lastCheck: { checkedAt: expect.stringMatching(ISO), problem: null },
      },
    });
    expect(await saved()).toEqual(body.settings);
    expect(provider.requests).toHaveLength(1);
  });

  it('si la prueba falla la guarda igual, con lo que dijo el proveedor', async () => {
    provider.reply(401, apiError('authentication_error', 'invalid x-api-key'));

    await save().expect(200);

    expect((await saved()).lastCheck.problem).toMatchObject({ code: 'llm_invalid_credentials' });
  });

  it('sin una key nueva conserva la guardada', async () => {
    await save().expect(200);

    const { body } = await save({ provider: 'anthropic', model: 'claude-test-small' }).expect(200);

    expect(body.settings).toMatchObject({ model: { name: 'Claude Prueba Chico' }, apiKeyHint: 'A1b2' });
    expect(provider.requests[1].headers.authorization).toContain(KEY);
  });

  it('una key nueva reemplaza a la anterior', async () => {
    await save().expect(200);

    await save({ ...settings, apiKey: `  ${OTHER_KEY}\n` }).expect(200);

    expect((await saved()).apiKeyHint).toBe('Z9y8');
    expect(provider.requests[1].headers.authorization).toBe(`Bearer ${OTHER_KEY}`);
  });

  it('la primera vez la key es obligatoria', async () => {
    const { body } = await save({ provider: 'anthropic', model: 'claude-test-large' }).expect(400);

    expect(body).toMatchObject({ code: 'validation_failed', errors: [{ field: 'apiKey', code: 'required' }] });
    expect(await saved()).toBeNull();
  });

  it.each([
    ['una key muy corta', { apiKey: 'corta' }, 'apiKey', 'too_short'],
    ['una key con espacios', { apiKey: 'sk-ant prueba con espacios en el medio' }, 'apiKey', 'invalid'],
    ['un proveedor que no existe', { provider: 'otro' }, 'provider', 'invalid'],
    ['sin modelo', { model: ' ' }, 'model', 'required'],
    ['un modelo con un carácter nulo', { model: 'claude-test\u0000-large' }, 'model', 'invalid'],
    ['un modelo con medio emoji', { model: 'claude-test\ud83d' }, 'model', 'invalid'],
  ])('rechaza %s', async (_, change, field, code) => {
    const { body } = await save({ ...settings, ...change }).expect(400);

    expect(body.errors).toEqual([expect.objectContaining({ field, code })]);
    expect(provider.requests).toEqual([]);
  });

  it('borrarla vuelve a «no configurado»', async () => {
    await save().expect(200);

    await api().delete('/api/llm/settings').expect(204);

    expect(await saved()).toBeNull();
    await api().delete('/api/llm/settings').expect(204);
  });

  it('es de la cuenta del pedido', async () => {
    await save().expect(200);
    const other = await start();
    try {
      expect(await saved(other)).toBeNull();
      await api(other).delete('/api/llm/settings').expect(204);
      const { body } = await api(other).post('/api/llm/check').send({ provider: 'anthropic' }).expect(400);
      expect(body.errors).toEqual([expect.objectContaining({ field: 'apiKey', code: 'required' })]);
    } finally {
      await other.app.close();
    }
    expect((await saved()).apiKeyHint).toBe('A1b2');
  });
});

describe('Cambios mientras el proveedor contesta', () => {
  const later = { provider: 'anthropic', model: 'claude-test-small' };
  const remove = () => api().delete('/api/llm/settings').expect(204);
  const replace = () => save({ ...settings, apiKey: OTHER_KEY }).expect(200);

  /** Deja un pedido esperando al proveedor, hace `meanwhile` y recién ahí lo deja terminar. */
  async function during(pending: request.Test, release: () => void, meanwhile: () => Promise<unknown>) {
    const waiting = provider.requests.length + 1;
    const response = pending.then((each) => each);
    await vi.waitFor(() => expect(provider.requests).toHaveLength(waiting));
    await meanwhile();
    release();
    return response;
  }

  // Con el reloj quieto, todas las escrituras tienen la misma fecha: no alcanza para saber si algo cambió.
  beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-20T15:00:00Z') }));

  it.each([
    ['se borró', remove, null],
    ['se cargó otra key', replace, 'Z9y8'],
    ['se borró y se cargó otra key', () => remove().then(replace), 'Z9y8'],
  ])('si %s, guardar no la pisa', async (_, meanwhile, hint) => {
    await save().expect(200);

    const response = await during(save(later), provider.hold(), meanwhile);

    expect(response.body).toMatchObject({ status: 409, code: 'llm_settings_changed' });
    expect((await saved())?.apiKeyHint ?? null).toBe(hint);
  });

  it('entre dos primeras configuraciones a la vez queda la que se guardó antes', async () => {
    const response = await during(save(), provider.hold(), replace);

    expect(response.status).toBe(409);
    expect((await saved()).apiKeyHint).toBe('Z9y8');
  });

  it('la prueba de una key no queda anotada en la que la reemplazó', async () => {
    await save().expect(200);
    const release = provider.hold(401, apiError('authentication_error', 'invalid x-api-key'));

    const { body } = await during(check({ provider: 'anthropic', model: settings.model }), release, replace);

    expect(body.problem).toMatchObject({ code: 'llm_invalid_credentials' });
    expect((await saved()).lastCheck.problem).toBeNull();
  });

  it('cambiar solo el modelo no reescribe la credencial', async () => {
    const credential = async () =>
      (await account.app.get(PrismaService).llmSettings.findUniqueOrThrow({ where: { accountId: account.accountId } }))
        .credential;
    await save().expect(200);
    const before = await credential();

    await save(later).expect(200);

    expect(await credential()).toEqual(before);
  });
});

describe('Probar conexión', () => {
  it('prueba los valores del formulario sin guardarlos, y trae los modelos', async () => {
    const { body } = await check(settings).expect(200);

    expect(body).toEqual({
      checkedAt: expect.stringMatching(ISO),
      problem: null,
      models: [
        { id: 'claude-test-large', name: 'Claude Prueba Grande' },
        { id: 'claude-test-small', name: 'Claude Prueba Chico' },
      ],
    });
    expect(provider.requests).toMatchObject([{ method: 'GET', path: '/v1/models' }]);
    expect(await saved()).toBeNull();
  });

  it('se puede probar solo la key, para elegir después el modelo', async () => {
    const { body } = await check({ provider: 'anthropic', apiKey: KEY }).expect(200);

    expect(body).toMatchObject({ problem: null, models: [{}, {}] });
  });

  it('ofrece solo los modelos que sirven para lo que hace la app', async () => {
    const no = { supported: false };
    const yes = { supported: true };
    provider.reply(200, {
      has_more: false,
      data: [
        model('claude-test-useful', 'Claude Prueba Útil'),
        model('claude-test-retired', 'Claude Prueba Retirado', { lifecycle: 'retired' }),
        model('claude-test-text-only', 'Claude Prueba Texto', {
          capabilities: { structured_outputs: no, effort: { ...yes, low: yes, medium: yes } },
        }),
        model('claude-test-fixed-effort', 'Claude Prueba Fijo', {
          capabilities: { structured_outputs: yes, effort: { ...no, low: no, medium: no } },
        }),
      ],
    });

    const { body } = await check({ provider: 'anthropic', apiKey: KEY }).expect(200);

    expect(body.models.map((each: { id: string }) => each.id)).toEqual(['claude-test-useful']);
  });

  it('avisa si el modelo no existe, y trae los que sí', async () => {
    const { body } = await check({ ...settings, model: 'claude-test-missing' }).expect(200);

    expect(body.problem).toMatchObject({ code: 'llm_model_not_found' });
    expect(body.models).toHaveLength(2);
  });

  it.each([
    [401, apiError('authentication_error', 'invalid x-api-key'), 'llm_invalid_credentials'],
    [402, apiError('billing_error', 'Payment required'), 'llm_quota_exceeded'],
    [403, apiError('permission_error', 'Not allowed'), 'llm_permission_denied'],
    [429, apiError('rate_limit_error', 'Slow down'), 'llm_rate_limited'],
    [
      429,
      apiError('rate_limit_error', 'You have reached…', { error_code: 'enforced_spend_limit_reached' }),
      'llm_quota_exceeded',
    ],
    [400, apiError('invalid_request_error', 'You have reached your specified API usage limits.'), 'llm_quota_exceeded'],
    [400, apiError('invalid_request_error', 'Your credit balance is too low'), 'llm_quota_exceeded'],
    [400, apiError('invalid_request_error', 'Otra cosa'), 'llm_provider_error'],
    [500, apiError('api_error', 'Internal'), 'llm_unavailable'],
    [504, apiError('timeout_error', 'Timed out'), 'llm_timeout'],
    [529, apiError('overloaded_error', 'Overloaded'), 'llm_unavailable'],
  ])('traduce el error %i del proveedor (caso %#)', async (status, reply, code) => {
    provider.reply(status, reply);

    const { body } = await check(settings).expect(200);

    expect(body).toMatchObject({ problem: { code }, models: [] });
    expect(provider.requests).toHaveLength(1);
  });

  it('los encabezados del entorno no reemplazan la key del usuario', async () => {
    vi.stubEnv('ANTHROPIC_CUSTOM_HEADERS', 'Authorization: Bearer del-entorno\nX-Api-Key: del-entorno');

    await check(settings).expect(200);

    expect(provider.requests[0].headers.authorization).toBe(`Bearer ${KEY}`);
    expect(JSON.stringify(provider.requests[0].headers)).not.toContain('del-entorno');
  });

  it('si no llega al proveedor, informa «sin conexión»', async () => {
    await provider.close();

    const { body } = await check(settings).expect(200);

    expect(body.problem).toMatchObject({ code: 'llm_unreachable' });
  });

  it('si el proveedor no responde en 10 segundos, informa «sin conexión»', async () => {
    provider.hang();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const done = vi.fn();
    const result = account.app
      .get(LlmClient)
      .check({ provider: 'anthropic', model: null, credential: { type: 'api_key', apiKey: KEY } })
      .finally(done);

    await vi.advanceTimersByTimeAsync(9_999);
    expect(done).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);

    expect((await result).error?.code).toBe('unreachable');
  });

  it('probar la configuración guardada actualiza su última prueba', async () => {
    await save().expect(200);
    provider.reply(401, apiError('authentication_error', 'invalid x-api-key'));

    await check({ provider: 'anthropic', model: 'claude-test-large' }).expect(200);

    expect((await saved()).lastCheck.problem).toMatchObject({ code: 'llm_invalid_credentials' });
  });

  it('probar otros valores no toca la última prueba de la guardada', async () => {
    await save().expect(200);
    const before = await saved();
    provider.reply(401, apiError('authentication_error', 'invalid x-api-key'));

    await check({ ...settings, apiKey: OTHER_KEY }).expect(200);
    await check({ provider: 'anthropic', model: 'claude-test-missing' }).expect(200);

    expect(await saved()).toEqual(before);
  });
});

describe('Guardado de la API key', () => {
  it('en la base queda cifrada', async () => {
    await save().expect(200);

    const [row] = await account.app.get(PrismaService).$queryRaw<{ credential: Uint8Array }[]>`
      SELECT * FROM llm_settings WHERE account_id = ${account.accountId}::uuid`;
    const stored = JSON.stringify(row) + Buffer.from(row.credential).toString('latin1');

    expect(stored).toContain('claude-test-large');
    expect(stored).not.toContain(KEY);
    expect(stored).not.toContain('A1b2');
    expect(stored).not.toContain('"type":"api_key"');
  });

  it('la clave maestra se genera al arrancar, solo la lee el back y sobrevive a un reinicio', async () => {
    const [file, ...others] = readdirSync(secretsDir);
    expect(others).toEqual([]);
    expect(statSync(path.join(secretsDir, file)).mode & 0o777).toBe(0o600);
    const generated = readFileSync(path.join(secretsDir, file));
    expect(generated).toHaveLength(32);

    const restarted = await start();
    await restarted.app.close();

    expect(readFileSync(path.join(secretsDir, file))).toEqual(generated);
  });

  it('si se pierde la clave maestra, hay que volver a cargar la key', async () => {
    await save().expect(200);
    for (const file of readdirSync(secretsDir)) rmSync(path.join(secretsDir, file));
    const restarted = await start(account.accountId);
    try {
      expect(await saved(restarted)).toBeNull();
      await api(restarted).put('/api/llm/settings').send(settings).expect(200);
      expect((await saved(restarted)).apiKeyHint).toBe('A1b2');
    } finally {
      await restarted.app.close();
    }
  });

  it.each([
    ['vacía', Buffer.alloc(0)],
    ['cortada', Buffer.from('media clave')],
  ])('con la clave maestra %s se puede volver a cargar la key, y el archivo dañado se conserva', async (_, damaged) => {
    await save().expect(200);
    writeFileSync(path.join(secretsDir, 'master.key'), damaged);
    const output = captureOutput();

    expect(await saved()).toBeNull();
    await save().expect(200);

    expect((await saved()).apiKeyHint).toBe('A1b2');
    expect(readFileSync(path.join(secretsDir, 'master.key'))).toHaveLength(32);
    const [aside, ...others] = readdirSync(secretsDir).filter((file) => file !== 'master.key');
    expect(others).toEqual([]);
    expect(readFileSync(path.join(secretsDir, aside))).toEqual(damaged);
    expect(output.records()).toContainEqual(
      expect.objectContaining({ context: 'MasterKey', message: expect.stringContaining('dañada'), aside }),
    );
  });

  it('la credencial cifrada de una cuenta no sirve en otra', async () => {
    await save().expect(200);
    const other = await start();
    try {
      await other.app.get(PrismaService).$executeRaw`
        INSERT INTO llm_settings (account_id, provider, model, model_name, credential, checked_at, updated_at)
        SELECT ${other.accountId}::uuid, provider, model, model_name, credential, checked_at, updated_at
        FROM llm_settings WHERE account_id = ${account.accountId}::uuid`;

      expect(await saved(other)).toBeNull();
    } finally {
      await other.app.close();
    }
  });
});
