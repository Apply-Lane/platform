import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { loadConfig } from '../src/config/index.js';
import { ChatGptConnectionStore } from '../src/llm/chatgpt/chatgpt-connection.store.js';
import { PrismaService } from '../src/prisma/index.js';
import { startAsNewAccount, type AccountApp } from './accounts.js';
import { apiError, startFakeAnthropic, type FakeAnthropic } from './fake-anthropic.js';
import { captureOutput } from './output.js';
import { chatGptModel, startFakeOpenAi, type FakeOpenAi, type Grant } from './fake-openai.js';

const KEY = 'sk-ant-test-0123456789-not-a-real-key-A1b2';
const ORIGIN = 'http://localhost:3000';
const CALLBACK = 'http://127.0.0.1:3000/auth/chatgpt/callback';

let openAi: FakeOpenAi;
let anthropic: FakeAnthropic;
let secretsDir: string;
let account: AccountApp;

const start = (accountId?: string, logLevel = 'fatal') =>
  startAsNewAccount(
    undefined,
    loadConfig({
      ...process.env,
      OPENAI_AUTH_URL: openAi.url,
      OPENAI_API_URL: openAi.url,
      ANTHROPIC_API_URL: anthropic.url,
      SECRETS_DIR: secretsDir,
      LOG_LEVEL: logLevel,
    }),
    { accountId },
  );
const api = (of: AccountApp = account) => request(of.app.getHttpServer());
const status = async (of?: AccountApp) => (await api(of).get('/api/llm/chatgpt').expect(200)).body;
const saved = async (of?: AccountApp) => (await api(of).get('/api/llm/settings').expect(200)).body.settings;
const startLogin = async (body: object = {}): Promise<string> =>
  (
    await api()
      .post('/api/llm/chatgpt/login')
      .send({ origin: ORIGIN, ...body })
      .expect(200)
  ).body.authorizationUrl;
const callback = async (body: object) =>
  (await api().post('/api/llm/chatgpt/login/callback').send(body).expect(200)).body;
const login = async (grant?: Grant, body?: object) => callback(openAi.grant(await startLogin(body), grant));
const cancelLogin = () => api().delete('/api/llm/chatgpt/login').expect(204);
const disconnect = async () => (await api().delete('/api/llm/chatgpt').expect(200)).body;
const choose = (model = 'gpt-test-large') => api().put('/api/llm/settings').send({ provider: 'openai', model });
const useClaude = () =>
  api().put('/api/llm/settings').send({ provider: 'anthropic', model: 'claude-test-large', apiKey: KEY }).expect(200);
const connected = { outcome: 'connected' };
const NO_PLAN = 'openid profile email offline_access';

beforeEach(async () => {
  [openAi, anthropic] = await Promise.all([startFakeOpenAi(), startFakeAnthropic()]);
  secretsDir = mkdtempSync(path.join(tmpdir(), 'apply-lane-secrets-'));
  account = await start();
});

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  await account.app.close();
  await Promise.all([openAi.close(), anthropic.close()]);
  rmSync(secretsDir, { recursive: true, force: true });
});

describe('Entrar con ChatGPT', () => {
  it('conecta la cuenta, trae los modelos de su plan y no configura nada hasta que se elige uno', async () => {
    expect(await status()).toEqual({
      connected: false,
      waiting: false,
      newAccount: false,
      registered: false,
      models: [],
      lastModel: null,
      problem: null,
    });

    expect(await login()).toEqual(connected);

    expect(await status()).toEqual({
      connected: true,
      waiting: false,
      newAccount: false,
      registered: true,
      models: [
        { id: 'gpt-test-large', name: 'GPT Prueba Grande' },
        { id: 'gpt-test-small', name: 'GPT Prueba Chico' },
      ],
      lastModel: null,
      problem: null,
    });
    expect(await saved()).toBeNull();

    const { body } = await choose().expect(200);

    expect(body.settings).toEqual({
      provider: 'openai',
      model: { id: 'gpt-test-large', name: 'GPT Prueba Grande' },
      credentialType: 'chatgpt_plan',
      apiKeyHint: null,
      lastCheck: { checkedAt: expect.any(String), problem: null },
    });
    expect(await saved()).toEqual(body.settings);
  });

  it('la primera vez se registra, y el canje usa el cliente que le dieron', async () => {
    const url = new URL(await startLogin());
    const { code_challenge, state, nonce, ext_agent_host_id, ...rest } = Object.fromEntries(url.searchParams);

    expect(url.origin + url.pathname).toBe(`${openAi.url}/api/accounts/authorize`);
    expect(rest).toEqual({
      client_id: 'dynamic_agent_client',
      agent_name_hint: 'Apply Lane',
      response_type: 'code',
      redirect_uri: CALLBACK,
      scope: 'openid profile email offline_access resource.invoke chatgpt.tokens.use.direct',
      resource: 'https://api.openai.com/v1',
      code_challenge_method: 'S256',
    });
    expect(ext_agent_host_id).toMatch(/^urn:uuid:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-/);
    for (const each of [state, nonce, code_challenge]) expect(each.length).toBeGreaterThanOrEqual(43);

    const granted = openAi.grant(url.href);
    await callback(granted);

    const [{ form }] = openAi.to(openAi.paths.TOKEN);
    expect(form).toEqual({
      grant_type: 'authorization_code',
      client_id: granted.clientId,
      code: granted.code,
      code_verifier: expect.any(String),
      redirect_uri: CALLBACK,
      resource: 'https://api.openai.com/v1',
    });
    expect(createHash('sha256').update(form.code_verifier).digest('base64url')).toBe(code_challenge);
  });

  it('las veces siguientes reutiliza el registro, también después de desconectar', async () => {
    const first = new URL(await startLogin());
    const { clientId, ...granted } = openAi.grant(first.href);
    await callback({ ...granted, clientId });
    await disconnect();

    const again = new URL(await startLogin());

    expect(again.searchParams.get('client_id')).toBe(clientId);
    expect(again.searchParams.has('agent_name_hint')).toBe(false);
    expect(again.searchParams.get('ext_agent_host_id')).toBe(first.searchParams.get('ext_agent_host_id'));
    for (const name of ['state', 'nonce', 'code_challenge']) {
      expect(again.searchParams.get(name)).not.toBe(first.searchParams.get(name));
    }
    expect(await callback(openAi.grant(again.href))).toEqual(connected);
  });

  it.each([
    ['http://localhost', 'http://127.0.0.1/auth/chatgpt/callback'],
    ['http://localhost:3100', 'http://127.0.0.1:3100/auth/chatgpt/callback'],
    ['http://127.0.0.1:3100', 'http://127.0.0.1:3100/auth/chatgpt/callback'],
  ])('desde %s vuelve por %s', async (origin, redirect) => {
    const url = await startLogin({ origin });

    expect(new URL(url).searchParams.get('redirect_uri')).toBe(redirect);
    expect(await callback(openAi.grant(url))).toEqual(connected);
  });

  it.each([
    'https://otro.test',
    'http://otro.test:3000',
    'http://localhost.otro.test',
    'http://localhost:3000/x',
    'http://localhost:99999',
  ])('no vuelve a otro sitio: rechaza %s', async (origin) => {
    const { body } = await api().post('/api/llm/chatgpt/login').send({ origin }).expect(400);

    expect(body.errors).toMatchObject([{ field: 'origin', code: 'invalid' }]);
  });

  it.each([
    ['los segundos como texto', { expires_in: '3600' }],
    ['sin cuánto dura', { expires_in: undefined }],
    ['sin los permisos, que entonces son los pedidos', { scope: undefined }],
    ['los permisos en una lista', { scope: ['openid', 'chatgpt.tokens.use.direct'] }],
  ])('conecta aunque OpenAI mande %s', async (_, change) => {
    openAi.changeTokenAnswer(change);

    expect(await login()).toEqual(connected);
    await choose().expect(200);
    expect(openAi.refreshes()).toEqual([]);
  });

  it.each([
    ['un cliente con otra forma', { clientId: 'oaiapp:raro.1/2' }, {}],
    ['el emisor con una barra al final', {}, { iss: () => `${openAi.url}/` }],
  ])('conecta con %s', async (_, grant, { iss }: { iss?: () => string }) => {
    const granted = openAi.grant(await startLogin(), grant);

    expect(await callback({ ...granted, ...(iss && { iss: iss() }) })).toEqual(connected);
  });

  it('mientras se espera, lo dice', async () => {
    await startLogin();
    expect(await status()).toMatchObject({ waiting: true, newAccount: false });
    await cancelLogin();
    expect((await status()).waiting).toBe(false);
    await startLogin({ newAccount: true });
    expect(await status()).toMatchObject({ waiting: true, newAccount: true });
  });
});

describe('Un inicio de sesión que no termina', () => {
  const before = { connected: false, models: [] };

  it('si el usuario lo rechaza, no se canjea nada y queda la configuración que había', async () => {
    await useClaude();
    const settings = await saved();
    const { state } = openAi.grant(await startLogin());

    expect(await callback({ state, error: 'access_denied' })).toEqual({ outcome: 'cancelled' });

    expect(await saved()).toEqual(settings);
    expect(await status()).toMatchObject({ ...before, waiting: false });
    expect(openAi.to(openAi.paths.TOKEN)).toEqual([]);
  });

  it('un callback con otro `state` no cambia nada, ni corta el que se espera', async () => {
    const granted = openAi.grant(await startLogin());

    const other = { outcome: 'expired' };
    expect(await callback({ ...granted, state: 'otro' })).toEqual(other);
    expect(await callback({ state: 'otro', error: 'access_denied' })).toEqual(other);
    expect(await callback({})).toEqual(other);

    expect(openAi.requests).toEqual([]);
    expect(await callback(granted)).toEqual(connected);
  });

  it('un callback repetido no se canjea dos veces', async () => {
    const granted = openAi.grant(await startLogin());
    await callback(granted);

    expect((await callback(granted)).outcome).toBe('expired');

    expect(openAi.to(openAi.paths.TOKEN)).toHaveLength(1);
    expect((await status()).connected).toBe(true);
  });

  it('dos callbacks a la vez se canjean una sola vez', async () => {
    const granted = openAi.grant(await startLogin());

    const outcomes = (await Promise.all([callback(granted), callback(granted)])).map(({ outcome }) => outcome);

    expect(outcomes.sort()).toEqual(['connected', 'expired']);
    expect(openAi.to(openAi.paths.TOKEN)).toHaveLength(1);
  });

  it('vence a los 10 minutos', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const granted = openAi.grant(await startLogin());
    vi.setSystemTime(Date.now() + 10 * 60_000);

    expect((await status()).waiting).toBe(false);
    expect((await callback(granted)).outcome).toBe('expired');
    expect(openAi.requests).toEqual([]);
  });

  it('empezar otro deja sin efecto el anterior', async () => {
    const first = openAi.grant(await startLogin());
    const second = openAi.grant(await startLogin());

    expect((await callback(first)).outcome).toBe('expired');
    expect((await callback(second)).outcome).toBe('connected');
  });

  it('de dos que empiezan a la vez, sirve el último', async () => {
    const store = account.app.get(ChatGptConnectionStore);
    const startInDb = store.startLogin.bind(store);
    vi.spyOn(store, 'startLogin').mockImplementationOnce(async (...args) => {
      const registration = await startInDb(...args);
      await new Promise((resolve) => setTimeout(resolve, 200));
      return registration;
    });
    const first = startLogin();
    await vi.waitFor(() => expect(store.startLogin).toHaveBeenCalledOnce());

    const urls = await Promise.all([first, startLogin()]);

    expect((await callback(openAi.grant(urls[0]!))).outcome).toBe('expired');
    expect((await callback(openAi.grant(urls[1]!))).outcome).toBe('connected');
  });

  it('desconectar mientras se traen los modelos no da por conectado', async () => {
    const granted = openAi.grant(await startLogin());
    const release = openAi.hold(openAi.paths.MODELS);
    const pending = callback(granted);
    await vi.waitFor(() => expect(openAi.to(openAi.paths.MODELS)).toHaveLength(1));
    await disconnect();
    release();

    expect((await pending).outcome).toBe('expired');
  });

  it('elegir un modelo con otro inicio de sesión a medias lo deja sin efecto', async () => {
    await login();
    const granted = openAi.grant(await startLogin());
    await choose().expect(200);

    expect(await status()).toMatchObject({ connected: true, waiting: false });
    expect((await callback(granted)).outcome).toBe('expired');
  });

  const interruptions: [string, () => Promise<unknown>][] = [
    ['cancelar', cancelLogin],
    ['desconectar', disconnect],
    ['cargar una API key', useClaude],
  ];

  it.each(interruptions)('después de %s, el callback no cambia nada', async (_, interrupt) => {
    const granted = openAi.grant(await startLogin());
    await interrupt();
    const settings = await saved();
    expect((await status()).waiting).toBe(false);

    expect((await callback(granted)).outcome).toBe('expired');

    expect(await status()).toMatchObject(before);
    expect(await saved()).toEqual(settings);
    expect(openAi.to(openAi.paths.TOKEN)).toEqual([]);
  });

  it.each(interruptions)(
    '%s mientras se canjea el código también lo corta, y revoca los tokens',
    async (_, interrupt) => {
      const granted = openAi.grant(await startLogin());
      const release = openAi.hold(openAi.paths.TOKEN);
      const pending = callback(granted);
      await vi.waitFor(() => expect(openAi.to(openAi.paths.TOKEN)).toHaveLength(1));
      await interrupt();
      release();

      expect((await pending).outcome).toBe('expired');
      expect(await status()).toMatchObject(before);
      await vi.waitFor(() => expect(openAi.activeRefreshTokens()).toEqual([]));
    },
  );

  it.each([
    ['otro emisor', { iss: 'https://otro.test' }],
    ['otro destinatario', { aud: 'oaiapp_otra' }],
    ['otro `nonce`', { nonce: 'otro' }],
    ['ya vencido', { exp: 1_700_000_000 }],
    ['sin cuenta', { sub: undefined }],
  ])('no acepta un ID token con %s', async (_, claims) => {
    expect((await login({ claims })).outcome).toBe('failed');

    expect(await status()).toMatchObject(before);
    expect(openAi.activeRefreshTokens()).toEqual([]);
  });

  it('no acepta un ID token firmado con otra clave', async () => {
    const other = await startFakeOpenAi();
    openAi.reply('/.well-known/jwks.json', 200, await (await fetch(`${other.url}/.well-known/jwks.json`)).json());
    await other.close();

    expect((await login()).outcome).toBe('failed');
    expect(await status()).toMatchObject(before);
  });

  it('un ID token válido sin permiso para usar el plan no conecta', async () => {
    expect((await login({ scope: NO_PLAN })).outcome).toBe('plan_not_shared');

    expect(await status()).toMatchObject(before);
    expect(openAi.activeRefreshTokens()).toEqual([]);
  });

  it('si no compartió el plan, el intento siguiente vuelve a pedir el permiso, y los de después no', async () => {
    await login({ scope: NO_PLAN });
    expect(await status()).toMatchObject({ connected: false, registered: true });

    const again = await startLogin();
    const { client_id, prompt, scope } = Object.fromEntries(new URL(again).searchParams);
    expect({ client_id, prompt }).toEqual({ client_id: expect.stringMatching(/^oaiapp_/), prompt: 'consent' });
    expect(scope).toBe('openid profile email offline_access resource.invoke chatgpt.tokens.use.direct');
    expect(await callback(openAi.grant(again))).toEqual(connected);

    expect(new URL(await startLogin()).searchParams.has('prompt')).toBe(false);
  });

  it('el permiso se sigue pidiendo hasta que lo da', async () => {
    await login({ scope: NO_PLAN });
    const { state } = openAi.grant(await startLogin());
    await callback({ state, error: 'access_denied' });

    expect(new URL(await startLogin()).searchParams.get('prompt')).toBe('consent');
  });

  it('un registro nuevo sin el cliente, o uno conocido con otro, no se canjea', async () => {
    const { clientId, ...incomplete } = openAi.grant(await startLogin());
    expect((await callback(incomplete)).outcome).toBe('failed');
    expect((await callback({ ...incomplete, clientId })).outcome).toBe('expired');
    expect(openAi.to(openAi.paths.TOKEN)).toEqual([]);

    await login();
    const known = openAi.grant(await startLogin());
    expect((await callback({ ...known, clientId: 'oaiapp_otro' })).outcome).toBe('failed');
    expect(openAi.to(openAi.paths.TOKEN)).toHaveLength(1);
  });

  it('una respuesta que dice venir de otro emisor no se canjea', async () => {
    const granted = openAi.grant(await startLogin());

    expect((await callback({ ...granted, iss: 'https://otro.test' })).outcome).toBe('failed');
    expect(openAi.to(openAi.paths.TOKEN)).toEqual([]);
  });

  it('si OpenAI rechaza el código, el intento siguiente usa el registro que ya se hizo', async () => {
    openAi.reply(openAi.paths.TOKEN, 400, { error: 'invalid_grant' });
    const granted = openAi.grant(await startLogin());
    expect((await callback(granted)).outcome).toBe('failed');

    const again = await startLogin();

    expect(new URL(again).searchParams.get('client_id')).toBe(granted.clientId);
    expect(await callback(openAi.grant(again))).toEqual(connected);
  });

  it('si OpenAI ya no conoce el registro, el intento siguiente hace otro', async () => {
    await login();
    openAi.reply(openAi.paths.TOKEN, 401, { error: 'invalid_client' });
    expect((await login()).outcome).toBe('failed');

    expect(new URL(await startLogin()).searchParams.get('client_id')).toBe('dynamic_agent_client');
    expect((await status()).connected).toBe(true);
  });

  it('si OpenAI no da sus claves de firma, no dice que el inicio de sesión no vale', async () => {
    openAi.reply('/.well-known/jwks.json', 503, {});

    expect((await login()).outcome).toBe('unavailable');
    expect(openAi.activeRefreshTokens()).toEqual([]);
  });

  it.each(['access_token', 'id_token'])(
    'una respuesta sin `%s` no conecta, y da de baja lo que trajo',
    async (field) => {
      openAi.changeTokenAnswer({ [field]: undefined });

      expect((await login()).outcome).toBe('failed');
      expect(await status()).toMatchObject(before);
      expect(openAi.activeRefreshTokens()).toEqual([]);
    },
  );

  it('si OpenAI no contesta, lo distingue de un rechazo', async () => {
    openAi.cut(openAi.paths.TOKEN);

    expect((await login()).outcome).toBe('unavailable');
  });

  it('conecta aunque no se puedan traer los modelos, y dice por qué', async () => {
    openAi.reply(openAi.paths.MODELS, 403, {
      error: { code: 'subscription_sharing_user_not_eligible', message: 'No' },
    });

    expect(await login()).toEqual(connected);

    expect(await status()).toMatchObject({ connected: true, models: [], problem: { code: 'llm_plan_not_eligible' } });
  });
});

describe('El log de un inicio de sesión que falla', () => {
  let output: ReturnType<typeof captureOutput>;
  beforeEach(async () => {
    const { accountId } = account;
    await account.app.close();
    output = captureOutput();
    account = await start(accountId, 'log');
  });
  const logged = () => output.records().find(({ message }) => message === 'No se pudo entrar con ChatGPT');

  it.each([
    ['un error de OpenAI', { code: undefined, error: 'invalid_scope' }, 'callback_error', 'invalid_scope'],
    ['un error con otra forma', { code: undefined, error: 'El token abc no vale' }, 'callback_error', undefined],
    ['otro emisor', { iss: 'https://otro.test' }, 'issuer_mismatch', undefined],
    ['sin el código', { code: undefined }, 'code_missing', undefined],
    ['sin el cliente', { clientId: undefined }, 'client_missing', undefined],
    ['el cliente genérico', { clientId: 'dynamic_agent_client' }, 'client_missing', undefined],
    ['un cliente que no es un identificador', { clientId: 'con espacios' }, 'client_format', undefined],
    ['un cliente larguísimo', { clientId: 'x'.repeat(501) }, 'client_format', undefined],
  ])('con %s dice por qué', async (_, change, reason, providerCode) => {
    const granted = { ...openAi.grant(await startLogin()), ...change };

    expect((await callback(granted)).outcome).toBe('failed');

    expect(logged()).toMatchObject({ level: 'warn', reason });
    expect(logged()?.providerCode).toBe(providerCode);
    expect(output.all()).not.toContain('abc');
    expect(openAi.requests).toEqual([]);
  });

  it('con otro cliente que el registrado dice por qué', async () => {
    await login();

    await callback({ ...openAi.grant(await startLogin()), clientId: 'oaiapp_otro' });

    expect(logged()).toMatchObject({ reason: 'client_mismatch' });
  });
});

describe('Volver a entrar', () => {
  it('conserva el modelo elegido, y la API key no se pierde hasta elegir uno', async () => {
    await login();
    await choose('gpt-test-small').expect(200);

    await login();
    expect((await saved()).model.id).toBe('gpt-test-small');

    await useClaude();
    expect(await status()).toMatchObject({ connected: false, lastModel: 'gpt-test-small' });
    await login();
    expect(await saved()).toMatchObject({ provider: 'anthropic', apiKeyHint: 'A1b2' });
    expect(await status()).toMatchObject({ connected: true, lastModel: 'gpt-test-small' });
  });

  it('con el modelo elegido, la última prueba es la de la sesión nueva', async () => {
    await login();
    await choose().expect(200);
    openAi.setModels([chatGptModel('gpt-test-small', 'GPT Prueba Chico')]);

    await login();

    expect((await saved()).lastCheck.problem).toMatchObject({ code: 'llm_model_not_found' });
  });

  it('con otra cuenta de ChatGPT no reemplaza la que había', async () => {
    await login({ subject: 'user-test-1' });
    const [active] = openAi.activeRefreshTokens();

    expect((await login({ subject: 'user-test-2' })).outcome).toBe('other_account');

    expect(openAi.activeRefreshTokens()).toContain(active);
    expect((await status()).connected).toBe(true);
  });

  it.each([
    ['es de otra cuenta', () => login({ subject: 'user-test-2' })],
    ['no se puede validar', () => login({ claims: { nonce: 'otro' } })],
    [
      'viene incompleto',
      async () => {
        openAi.changeTokenAnswer({ id_token: undefined });
        await login();
      },
    ],
  ])('si el nuevo %s, no pide ninguna baja: con el mismo cliente podría cerrar la que se usa', async (_, enter) => {
    await login();

    await enter();

    expect(openAi.to(openAi.paths.REVOKE)).toEqual([]);
    expect((await status()).connected).toBe(true);
  });

  it('sin una sesión abierta, la que se descarta se da de baja', async () => {
    await login();
    await disconnect();

    expect((await login({ subject: 'user-test-2' })).outcome).toBe('other_account');
    expect(openAi.activeRefreshTokens()).toEqual([]);
  });

  it('al cambiar de cuenta no quedan los modelos de la anterior, aunque no se puedan traer los nuevos', async () => {
    await login();
    openAi.reply(openAi.paths.MODELS, 503, {});
    expect((await login()).outcome).toBe('connected');
    expect((await status()).models).toHaveLength(2);

    openAi.reply(openAi.paths.MODELS, 503, {});
    await login({ subject: 'user-test-2' }, { newAccount: true });

    expect(await status()).toMatchObject({ connected: true, models: [], problem: { code: 'llm_unavailable' } });
  });

  it('para cambiar de cuenta se hace otro registro, y se revoca la sesión anterior', async () => {
    await login({ subject: 'user-test-1' });
    const [before] = openAi.activeRefreshTokens();

    const url = await startLogin({ newAccount: true });
    expect(new URL(url).searchParams.get('client_id')).toBe('dynamic_agent_client');
    expect(await callback(openAi.grant(url, { subject: 'user-test-2' }))).toEqual(connected);

    await vi.waitFor(() => expect(openAi.activeRefreshTokens()).toHaveLength(1));
    expect(openAi.activeRefreshTokens()).not.toContain(before);
    expect((await login({ subject: 'user-test-2' })).outcome).toBe('connected');
  });
});

describe('Desconectar', () => {
  const row = () =>
    account.app.get(PrismaService).chatGptConnection.findUniqueOrThrow({ where: { accountId: account.accountId } });

  it('borra los tokens guardados, la configuración y el permiso en OpenAI', async () => {
    await login();
    await choose().expect(200);
    const [token] = openAi.activeRefreshTokens();

    expect(await disconnect()).toEqual({ revoked: true });

    expect(await saved()).toBeNull();
    expect(await status()).toMatchObject({ connected: false, registered: true, models: [] });
    expect((await row()).session).toBeNull();
    expect(openAi.to(openAi.paths.REVOKE)).toMatchObject([
      { method: 'POST', form: { token, token_type_hint: 'refresh_token', client_id: (await row()).clientId } },
    ]);
  });

  it('sin haber elegido un modelo, deja la API key que había', async () => {
    await useClaude();
    await login();

    await disconnect();

    expect(await saved()).toMatchObject({ provider: 'anthropic', apiKeyHint: 'A1b2' });
    expect((await status()).connected).toBe(false);
  });

  it('una falla pasajera al revocar se reintenta', async () => {
    await login();
    openAi.reply(openAi.paths.REVOKE, 503, {});

    expect(await disconnect()).toEqual({ revoked: true });
    expect(openAi.activeRefreshTokens()).toEqual([]);
  });

  it('si no se pudo confirmar, borra igual los tokens y lo dice', async () => {
    await login();
    openAi.cut('/.well-known/openid-configuration', 9);

    expect(await disconnect()).toEqual({ revoked: false });
    expect((await row()).session).toBeNull();
  });

  it('no manda el token a una dirección de revocación de otro sitio', async () => {
    await login();
    const other = await startFakeOpenAi();
    openAi.reply('/.well-known/openid-configuration', 200, { revocation_endpoint: `${other.url}/revoke` });

    expect(await disconnect()).toEqual({ revoked: false });
    expect(other.requests).toEqual([]);
    await other.close();
  });

  it('sin una sesión no hace nada', async () => {
    expect(await disconnect()).toEqual({ revoked: true });
    expect(openAi.requests).toEqual([]);
  });
});

describe('Una sola conexión activa', () => {
  it('pasar a la API key borra la sesión de ChatGPT y la revoca', async () => {
    await login();
    await choose().expect(200);

    const { body } = await useClaude();

    expect(body).toMatchObject({ settings: { provider: 'anthropic' }, chatGptRevoked: true });
    expect((await status()).connected).toBe(false);
    expect(openAi.activeRefreshTokens()).toEqual([]);
  });

  it('avisa si al pasar a la API key no se pudo revocar', async () => {
    await login();
    openAi.cut('/.well-known/openid-configuration', 9);

    expect((await useClaude()).body.chatGptRevoked).toBe(false);
    expect((await status()).connected).toBe(false);
  });

  it.each([
    ['una key inválida', 401, 'authentication_error', 'llm_invalid_credentials'],
    ['el proveedor caído', 529, 'overloaded_error', 'llm_unavailable'],
  ])('con ChatGPT conectado, %s no lo reemplaza: dice la falla', async (_, code, type, problem) => {
    await login();
    await choose().expect(200);
    const before = await saved();
    anthropic.reply(code, apiError(type, 'x'));

    const { body } = await api()
      .put('/api/llm/settings')
      .send({ provider: 'anthropic', model: 'claude-test-large', apiKey: KEY });

    expect(body.code).toBe(problem);
    expect(await saved()).toEqual(before);
    expect((await status()).connected).toBe(true);
    expect(openAi.to(openAi.paths.REVOKE)).toEqual([]);
  });

  it.each([
    ['el servicio está caído', 503, 'llm_unavailable'],
    ['el plan no sirve', 403, 'llm_plan_permission_denied'],
  ])('con una API key guardada, si %s no se reemplaza: dice la falla', async (_, code, problem) => {
    await useClaude();
    await login();
    const before = await saved();
    openAi.reply(openAi.paths.MODELS, code, {});

    expect((await choose()).body.code).toBe(problem);

    expect(await saved()).toEqual(before);
    expect((await status()).connected).toBe(true);
  });

  it('sin otra conexión que perder, guarda aunque la prueba falle', async () => {
    await login();
    openAi.reply(openAi.paths.MODELS, 503, {});
    expect((await choose().expect(200)).body.settings.lastCheck.problem).toMatchObject({ code: 'llm_unavailable' });

    openAi.revokeAll();
    await api().post('/api/llm/check').send({ provider: 'openai', model: 'gpt-test-large' }).expect(200);
    expect((await status()).connected).toBe(false);
    anthropic.reply(401, apiError('authentication_error', 'x'));
    expect((await useClaude()).body.settings.lastCheck.problem).toMatchObject({ code: 'llm_invalid_credentials' });
  });

  it('pasar a ChatGPT borra la API key', async () => {
    await useClaude();
    await login();

    const { body } = await choose().expect(200);

    expect(body.settings).toMatchObject({ provider: 'openai', apiKeyHint: null });
    const row = await account.app
      .get(PrismaService)
      .llmSettings.findUniqueOrThrow({ where: { accountId: account.accountId } });
    expect(row.credential).toBeNull();
    await api().put('/api/llm/settings').send({ provider: 'anthropic', model: 'claude-test-large' }).expect(400);
  });

  it('sin entrar no se puede elegir un modelo de ChatGPT, y no acepta una API key', async () => {
    expect((await choose().expect(409)).body.code).toBe('llm_session_expired');
    const { body } = await api()
      .put('/api/llm/settings')
      .send({ provider: 'openai', model: 'gpt-test-large', apiKey: KEY })
      .expect(400);
    expect(body.errors).toMatchObject([{ field: 'apiKey', code: 'invalid' }]);
    expect(openAi.requests).toEqual([]);
  });

  it('desconectar mientras se guarda el modelo no deja una configuración sin sesión', async () => {
    await login();
    const release = openAi.holdAnswer(openAi.paths.MODELS);
    const asked = openAi.to(openAi.paths.MODELS).length;
    const pending = choose().then((response) => response);
    await vi.waitFor(() => expect(openAi.to(openAi.paths.MODELS)).toHaveLength(asked + 1));
    await disconnect();
    release();

    expect((await pending).body.code).toBe('llm_settings_changed');
    expect(await saved()).toBeNull();
  });

  it('borrar la configuración también desconecta', async () => {
    await login();
    await choose().expect(200);

    await api().delete('/api/llm/settings').expect(204);

    expect(await saved()).toBeNull();
    expect((await status()).connected).toBe(false);
    expect(openAi.activeRefreshTokens()).toEqual([]);
  });

  it('la sesión de una cuenta no se ve ni se corta desde otra', async () => {
    await login();
    const other = await start();
    try {
      expect(await status(other)).toMatchObject({ connected: false, registered: false });
      await api(other).delete('/api/llm/chatgpt').expect(200);
    } finally {
      await other.app.close();
    }
    expect((await status()).connected).toBe(true);
  });

  it('si se pierde la clave maestra, hay que volver a entrar y el modelo queda', async () => {
    await login();
    await choose().expect(200);
    rmSync(path.join(secretsDir, 'master.key'));

    expect(await status()).toMatchObject({ connected: false, registered: true });
    expect(await saved()).toMatchObject({
      model: { id: 'gpt-test-large' },
      lastCheck: { problem: { code: 'llm_session_expired' } },
    });

    expect(await login()).toEqual(connected);
    expect((await saved()).lastCheck.problem).toBeNull();
  });
});
