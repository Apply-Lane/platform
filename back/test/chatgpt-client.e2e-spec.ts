import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { loadConfig } from '../src/config/index.js';
import { LlmClient, LlmValidationError, type LlmRequest } from '../src/llm/index.js';
import { PrismaService } from '../src/prisma/index.js';
import { startAsNewAccount, type AccountApp } from './accounts.js';
import { startFakeAnthropic } from './fake-anthropic.js';
import { completion, openAiError, startFakeOpenAi, type FakeOpenAi } from './fake-openai.js';
import { captureOutput } from './output.js';

const POSTING = 'Nubix Pagos busca una persona para el equipo de cobros';
const HOUR = 3600;

let openAi: FakeOpenAi;
let secretsDir: string;
let account: AccountApp;

const api = () => request(account.app.getHttpServer());
const startLogin = async (): Promise<string> =>
  (await api().post('/api/llm/chatgpt/login').send({ origin: 'http://localhost:3000' }).expect(200)).body
    .authorizationUrl;
const callback = (body: object) => api().post('/api/llm/chatgpt/login/callback').send(body).expect(200);
const login = async () => void (await callback(openAi.grant(await startLogin())));
const saved = async () => (await api().get('/api/llm/settings').expect(200)).body.settings;
const status = async () => (await api().get('/api/llm/chatgpt').expect(200)).body;
const disconnect = () => api().delete('/api/llm/chatgpt').expect(200);

const companyRequest = (change: Partial<LlmRequest<{ company: string }>> = {}): LlmRequest<{ company: string }> => ({
  accountId: account.accountId,
  task: 'probe.company',
  instructions: 'Return the hiring company.',
  input: POSTING,
  output: {
    schema: {
      type: 'object',
      additionalProperties: false,
      required: ['company'],
      properties: { company: { type: 'string' } },
    },
    parse(value) {
      const { company } = value as { company?: unknown };
      if (typeof company !== 'string') throw new LlmValidationError('company: tiene que ser un texto');
      return { company };
    },
  },
  maxOutputTokens: 100,
  effort: 'low',
  ...change,
});
const generate = (change?: Partial<LlmRequest<{ company: string }>>) =>
  account.app.get(LlmClient).generate(companyRequest(change));
/** El error de un pedido que falla. */
const failed = (change?: Partial<LlmRequest<{ company: string }>>) =>
  generate(change).then(
    () => undefined,
    (error: unknown) => error,
  );
const answer = (company = 'Nubix Pagos') => openAi.replyStream(completion({ company }));
/** Adelanta el reloj sin tocar los temporizadores. */
const later = (seconds: number) => vi.setSystemTime(Date.now() + seconds * 1000);

beforeEach(async () => {
  openAi = await startFakeOpenAi();
  secretsDir = mkdtempSync(path.join(tmpdir(), 'apply-lane-secrets-'));
  account = await startAsNewAccount(
    undefined,
    loadConfig({
      ...process.env,
      OPENAI_AUTH_URL: openAi.url,
      OPENAI_API_URL: openAi.url,
      SECRETS_DIR: secretsDir,
      LOG_LEVEL: 'fatal',
    }),
  );
  await login();
  await api().put('/api/llm/settings').send({ provider: 'openai', model: 'gpt-test-large' }).expect(200);
  openAi.requests.length = 0;
  vi.useFakeTimers({ toFake: ['Date'] });
});

afterEach(async () => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  await account.app.close();
  await openAi.close();
  rmSync(secretsDir, { recursive: true, force: true });
});

describe('Usar el LLM con el plan de ChatGPT', () => {
  it('pide una salida con el esquema, sin guardarla en OpenAI, y junta el stream', async () => {
    const [token] = await accessTokens();
    answer();

    expect(await generate()).toEqual({
      value: { company: 'Nubix Pagos' },
      provider: 'openai',
      model: 'gpt-test-large',
      usage: { inputTokens: 90, outputTokens: 20 },
      durationMs: expect.any(Number),
      attempts: 1,
    });

    const [sent] = openAi.requests;
    expect(sent.headers.authorization).toBe(`Bearer ${token}`);
    expect(sent.body).toEqual({
      model: 'gpt-test-large',
      instructions: 'Return the hiring company.',
      input: [{ role: 'user', content: POSTING }],
      reasoning: { effort: 'low' },
      text: { format: { type: 'json_schema', name: 'output', schema: companyRequest().output.schema, strict: true } },
      store: false,
      stream: true,
    });
  });

  it('si la respuesta no valida, reintenta una vez y le dice al modelo qué estuvo mal', async () => {
    openAi.replyStream(completion({ company: 7 }));
    answer();

    expect(await generate()).toMatchObject({ attempts: 2, usage: { inputTokens: 180, outputTokens: 40 } });
    expect(JSON.stringify(openAi.requests[1].body.input)).toContain('company: tiene que ser un texto');
  });

  const text = { type: 'response.output_text.delta', delta: '{"company":"Nubix"}' };
  const usage = { input_tokens: 90, output_tokens: 20 };
  it.each([
    ['se corta sin `response.completed`', [text], 'unavailable'],
    ['falla', [text, { type: 'response.failed', response: { error: { code: 'server_error' } } }], 'unavailable'],
    [
      'se queda sin cuota a mitad de camino',
      [text, { type: 'response.failed', response: { error: { code: 'subscription_sharing_usage_limit_exceeded' } } }],
      'plan_quota_exceeded',
    ],
    ['manda un error', [text, { type: 'error', code: 'rate_limit_exceeded', message: 'x' }], 'rate_limited'],
    [
      'queda incompleta',
      [text, { type: 'response.incomplete', response: { usage, incomplete_details: { reason: 'max_output_tokens' } } }],
      'output_truncated',
    ],
    [
      'la corta un filtro',
      [text, { type: 'response.incomplete', response: { usage, incomplete_details: { reason: 'content_filter' } } }],
      'refused',
    ],
    [
      'es un rechazo',
      [
        { type: 'response.refusal.delta', delta: 'No' },
        { type: 'response.completed', response: { usage } },
      ],
      'refused',
    ],
    [
      'dice que terminó con otro estado',
      [text, { type: 'response.completed', response: { usage, status: 'incomplete' } }],
      'provider_error',
    ],
  ])('si la respuesta %s, no usa lo que llegó', async (_, events, code) => {
    openAi.replyStream(events);

    expect(await failed()).toMatchObject({ code });
    expect(openAi.requests).toHaveLength(1);
  });

  it('corta una respuesta que no termina', async () => {
    openAi.replyStream(
      Array.from({ length: 200 }, () => ({ type: 'response.output_text.delta', delta: ' '.repeat(10) })),
      { end: false },
    );

    expect(await failed()).toMatchObject({ code: 'output_truncated' });
  });

  const megabyte = 'x'.repeat(2 ** 20);
  it.each([
    ['un evento sin fin', 'data: ', megabyte],
    ['eventos sin texto', '', `data: {"type":"response.reasoning.delta","delta":"${megabyte}"}\n\n`],
  ])('corta %s antes de llenar la memoria', async (_, start, piece) => {
    const sent = openAi.replyForever(start, piece);

    expect(await failed({ timeoutMs: 4000 })).toMatchObject({ code: 'output_truncated' });
    expect(sent()).toBeLessThan(40 * 2 ** 20);
  });

  it.each([
    [429, openAiError('subscription_sharing_usage_limit_exceeded'), 'plan_quota_exceeded'],
    [403, openAiError('subscription_sharing_user_not_eligible'), 'plan_not_eligible'],
    [503, openAiError('subscription_sharing_usage_unavailable'), 'unavailable'],
    [503, openAiError('subscription_sharing_user_unavailable'), 'unavailable'],
    [400, openAiError('subscription_sharing_unsupported_capability', 'x', 'text.format'), 'provider_error'],
    [400, openAiError('subscription_sharing_unsupported_capability', 'x', 'model'), 'model_not_found'],
    [403, openAiError('subscription_sharing_route_not_supported'), 'provider_error'],
    [403, openAiError('chatpass_v2_scope_not_authorized'), 'plan_permission_denied'],
    [403, openAiError('chatpass_v2_invalid_authorization_context'), 'plan_permission_denied'],
    [404, openAiError('model_not_found'), 'model_not_found'],
    [400, openAiError('context_length_exceeded'), 'context_exceeded'],
    [429, openAiError('rate_limit_exceeded'), 'rate_limited'],
    [403, { detail: 'Región no permitida' }, 'plan_permission_denied'],
    [503, { detail: 'Sin servicio' }, 'unavailable'],
    [500, 'no es JSON de error', 'unavailable'],
  ])('traduce el error %i (caso %#), sin repetir el pedido', async (status, body, code) => {
    openAi.reply(openAi.paths.RESPONSES, status, body);

    expect(await failed()).toMatchObject({ code });
    expect(openAi.requests).toHaveLength(1);
  });

  it('si no llega a OpenAI, es «sin conexión»', async () => {
    openAi.cut(openAi.paths.RESPONSES);

    expect(await failed()).toMatchObject({ code: 'unreachable' });
  });

  describe('cancelar y poner un tiempo máximo', () => {
    const waiting = [
      ['OpenAI no contesta', () => openAi.hang(openAi.paths.RESPONSES)],
      ['el stream queda por la mitad', () => openAi.replyStream([text], { end: false })],
    ] as const;

    it.each(waiting)('se puede cancelar mientras %s', async (_, wait) => {
      wait();
      const cancel = new AbortController();
      const failure = failed({ signal: cancel.signal });
      await vi.waitFor(() => expect(openAi.requests).toHaveLength(1));
      await new Promise((resolve) => setTimeout(resolve, 50));
      cancel.abort();

      expect(await failure).toMatchObject({ code: 'cancelled' });
    });

    it.each(waiting)('`timeoutMs` corta mientras %s', async (_, wait) => {
      wait();

      expect(await failed({ timeoutMs: 200 })).toMatchObject({ code: 'timeout' });
    });
  });

  it('las variables de entorno del SDK no cambian la credencial ni el destino', async () => {
    vi.stubEnv('OPENAI_API_KEY', 'del-entorno');
    vi.stubEnv('OPENAI_ORG_ID', 'del-entorno');
    vi.stubEnv('OPENAI_PROJECT_ID', 'del-entorno');
    vi.stubEnv('OPENAI_BASE_URL', 'https://otro.test');
    vi.stubEnv('OPENAI_CUSTOM_HEADERS', 'Authorization: Bearer del-entorno');
    answer();

    await generate();

    expect(JSON.stringify(openAi.requests[0].headers)).not.toContain('del-entorno');
  });
});

/** Los tokens que OpenAI tiene por vigentes: los de acceso se leen de lo que manda la app. */
async function accessTokens(): Promise<string[]> {
  await api().post('/api/llm/check').send({ provider: 'openai' }).expect(200);
  const used = openAi.to(openAi.paths.MODELS).map(({ headers }) => headers.authorization!.replace('Bearer ', ''));
  openAi.requests.length = 0;
  return used;
}

describe('Renovar la sesión de ChatGPT', () => {
  it('con el token vencido, el próximo pedido lo renueva solo', async () => {
    const [before] = await accessTokens();
    const [refresh] = openAi.activeRefreshTokens();
    later(HOUR);
    answer();

    await generate();

    const [renewal] = openAi.refreshes();
    expect(renewal.form).toEqual({
      grant_type: 'refresh_token',
      client_id: expect.stringMatching(/^oaiapp_/),
      refresh_token: refresh,
      resource: 'https://api.openai.com/v1',
    });
    expect(openAi.to(openAi.paths.RESPONSES)[0].headers.authorization).not.toContain(before);
    expect(openAi.activeRefreshTokens()).not.toContain(refresh);
  });

  it('usa el token de renovación nuevo la vez siguiente', async () => {
    for (let hour = 0; hour < 3; hour++) {
      later(HOUR);
      answer();
      await generate();
    }

    const used = openAi.refreshes().map(({ form }) => form.refresh_token);
    expect(new Set(used).size).toBe(3);
  });

  it('varios pedidos a la vez hacen una sola renovación', async () => {
    later(HOUR);
    for (let count = 0; count < 8; count++) answer();

    await Promise.all(Array.from({ length: 8 }, () => generate()));

    expect(openAi.refreshes()).toHaveLength(1);
  });

  it('si OpenAI rechaza un token que no venció, lo renueva una vez y repite el pedido', async () => {
    openAi.rejectAccessTokens();
    answer();
    // La respuesta cargada es para el primer pedido que llega: el rechazado.
    openAi.requests.length = 0;
    openAi.reply(openAi.paths.MODELS, 401, { detail: 'Token inválido' });

    const { body } = await api().post('/api/llm/check').send({ provider: 'openai' }).expect(200);

    expect(body.problem).toBeNull();
    expect(openAi.refreshes()).toHaveLength(1);
    expect(openAi.to(openAi.paths.MODELS)).toHaveLength(2);
  });

  it('un rechazo que llega tarde, con la sesión ya renovada por otro pedido, no la renueva de nuevo', async () => {
    const check = () => api().post('/api/llm/check').send({ provider: 'openai' }).expect(200);
    openAi.rejectAccessTokens();
    const release = openAi.holdAnswer(openAi.paths.MODELS);
    const late = check().then(({ body }) => body);
    await vi.waitFor(() => expect(openAi.to(openAi.paths.MODELS)).toHaveLength(1));

    expect((await check()).body.problem).toBeNull();
    release();

    expect((await late).problem).toBeNull();
    expect(openAi.refreshes()).toHaveLength(1);
  });

  it('si lo rechaza también después de renovar, pide volver a conectar y no insiste', async () => {
    for (let count = 0; count < 2; count++) {
      openAi.reply(openAi.paths.RESPONSES, 401, openAiError('subscription_sharing_invalid_user'));
    }

    expect(await failed()).toMatchObject({ code: 'session_expired' });

    expect(openAi.refreshes()).toHaveLength(1);
    expect((await saved()).lastCheck.problem).toMatchObject({ code: 'llm_session_expired' });
  });

  it.each([
    'invalid_grant',
    'invalid_refresh_token',
    'token_expired',
    'refresh_token_expired',
    'refresh_token_invalidated',
    'refresh_token_reused',
  ])('con `%s` pide volver a conectar, y conserva el modelo', async (code) => {
    later(HOUR);
    openAi.reply(openAi.paths.TOKEN, 400, code === 'invalid_grant' ? { error: code } : openAiError(code));

    expect(await failed()).toMatchObject({ code: 'session_expired' });

    expect(await status()).toMatchObject({ connected: false, registered: true });
    expect(await saved()).toMatchObject({
      model: { id: 'gpt-test-large' },
      lastCheck: { problem: { code: 'llm_session_expired' } },
    });
    expect(await failed()).toMatchObject({ code: 'session_expired' });
    expect(openAi.refreshes()).toHaveLength(1);

    await login();
    answer();
    expect((await generate()).value).toEqual({ company: 'Nubix Pagos' });
    expect((await saved()).lastCheck.problem).toBeNull();
  });

  it.each([
    ['error.type', { error: { type: 'invalid_grant', message: 'x' } }],
    ['error.code', { error: { type: 'invalid_request_error', code: 'refresh_token_expired' } }],
    ['detail.code', { detail: { code: 'refresh_token_expired' } }],
    ['error_code', { error_code: 'refresh_token_reused' }],
    ['code', { code: 'invalid_refresh_token' }],
  ])('entiende el rechazo si el código viene en `%s`', async (_, body) => {
    later(HOUR);
    openAi.reply(openAi.paths.TOKEN, 401, body);

    expect(await failed()).toMatchObject({ code: 'session_expired' });
    expect((await status()).connected).toBe(false);
  });

  it.each([
    [401, { detail: 'Token expired' }],
    [400, { error: 'otro' }],
    [401, 'no es JSON de error'],
  ])(
    'un rechazo %i que no dice por qué (caso %#) ofrece volver a conectar, sin borrar la sesión',
    async (code, body) => {
      later(HOUR);
      openAi.reply(openAi.paths.TOKEN, code, body);

      expect(await failed()).toMatchObject({ code: 'session_expired' });
      expect((await saved()).lastCheck.problem).toMatchObject({ code: 'llm_session_expired' });
      expect((await status()).connected).toBe(true);

      answer();
      expect((await generate()).value).toEqual({ company: 'Nubix Pagos' });
      expect((await saved()).lastCheck.problem).toBeNull();
    },
  );

  it('si OpenAI ya no conoce el registro, pide volver a conectar con uno nuevo', async () => {
    later(HOUR);
    openAi.reply(openAi.paths.TOKEN, 401, { error: 'invalid_client' });

    expect(await failed()).toMatchObject({ code: 'session_expired' });

    expect((await status()).connected).toBe(false);
    expect(await saved()).toMatchObject({
      model: { id: 'gpt-test-large' },
      lastCheck: { problem: { code: 'llm_session_expired' } },
    });
    expect(new URL(await startLogin()).searchParams.get('client_id')).toBe('dynamic_agent_client');
  });

  it.each([
    ['definitiva', 400, { error: 'invalid_grant' }],
    ['sin motivo', 401, { detail: 'x' }],
    ['pasajera', 503, {}],
  ])('una falla %s que llega después de volver a conectar no cuenta: usa la sesión nueva', async (_, code, body) => {
    const granted = openAi.grant(await startLogin());
    later(5 * 60);
    openAi.rejectAccessTokens();
    const release = openAi.holdReply(openAi.paths.TOKEN, code, body);
    openAi.reply(openAi.paths.RESPONSES, 401, { detail: 'x' });
    answer();
    const pending = generate();
    await vi.waitFor(() => expect(openAi.refreshes()).toHaveLength(1));
    await callback(granted);
    release();

    expect((await pending).value).toEqual({ company: 'Nubix Pagos' });
    expect((await status()).connected).toBe(true);
    expect((await saved()).lastCheck.problem).toBeNull();
  });

  it.each([
    ['la red', () => openAi.cut(openAi.paths.TOKEN), 'unreachable'],
    ['un 503', () => openAi.reply(openAi.paths.TOKEN, 503, {}), 'unavailable'],
    ['un 403 de la red', () => openAi.reply(openAi.paths.TOKEN, 403, 'x'), 'provider_error'],
  ])('una falla por %s no desconecta: el pedido siguiente la renueva', async (_, fail, code) => {
    later(HOUR);
    fail();

    expect(await failed()).toMatchObject({ code });
    expect((await status()).connected).toBe(true);

    answer();
    expect((await generate()).value).toEqual({ company: 'Nubix Pagos' });
  });

  it.each([
    [503, {}],
    [401, { detail: 'x' }],
  ])('si falla con un %i cuando al token le quedan minutos, usa el que hay', async (code, body) => {
    later(HOUR - 120);
    openAi.reply(openAi.paths.TOKEN, code, body);
    answer();

    expect((await generate()).value).toEqual({ company: 'Nubix Pagos' });
  });

  it('cancelar el pedido no corta la renovación, y el token nuevo queda guardado', async () => {
    later(HOUR);
    const release = openAi.hold(openAi.paths.TOKEN);
    const cancel = new AbortController();
    const cancelled = failed({ signal: cancel.signal });
    await vi.waitFor(() => expect(openAi.refreshes()).toHaveLength(1));
    cancel.abort();
    expect(await cancelled).toMatchObject({ code: 'cancelled' });
    release();
    await vi.waitFor(async () => expect((await accessTokens())[0]).toContain('secret-access'));

    answer();
    await generate();
    expect(openAi.activeRefreshTokens()).toHaveLength(1);
  });

  it('desconectar durante una renovación no revive la sesión, y el token nuevo se da de baja', async () => {
    later(HOUR);
    const release = openAi.holdAnswer(openAi.paths.TOKEN);
    const pending = failed();
    await vi.waitFor(() => expect(openAi.refreshes()).toHaveLength(1));
    await disconnect();
    release();

    expect(await pending).toMatchObject({ code: 'session_expired' });
    expect(await saved()).toBeNull();
    expect((await status()).connected).toBe(false);
    await vi.waitFor(() => expect(openAi.activeRefreshTokens()).toEqual([]));
  });

  it('empezar o cancelar otro inicio de sesión no pierde el token que se está renovando', async () => {
    later(HOUR);
    const release = openAi.hold(openAi.paths.TOKEN);
    answer();
    const pending = generate();
    await vi.waitFor(() => expect(openAi.refreshes()).toHaveLength(1));
    await startLogin();
    await api().delete('/api/llm/chatgpt/login').expect(204);
    release();
    await pending;

    later(HOUR);
    answer();
    await generate();
    expect(openAi.refreshes()).toHaveLength(2);
  });

  it('si la base falla justo al guardar el token nuevo, insiste', async () => {
    later(HOUR);
    const { chatGptConnection } = account.app.get(PrismaService);
    const release = openAi.hold(openAi.paths.TOKEN);
    answer();
    const pending = generate();
    await vi.waitFor(() => expect(openAi.refreshes()).toHaveLength(1));
    vi.spyOn(chatGptConnection, 'updateMany').mockRejectedValueOnce(new Error('sin base'));
    release();
    await pending;

    later(HOUR);
    answer();
    await generate();
    expect(openAi.refreshes()).toHaveLength(2);
  });

  it('al apagar el back, una renovación en curso termina y queda guardada', async () => {
    later(HOUR);
    const release = openAi.hold(openAi.paths.TOKEN);
    const pending = failed();
    await vi.waitFor(() => expect(openAi.refreshes()).toHaveLength(1));
    const closed = vi.fn();
    const closing = account.app.close().then(closed);
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(closed).not.toHaveBeenCalled();
    release();
    await closing;
    await pending;

    const { accountId } = account;
    account = await startAsNewAccount(
      undefined,
      loadConfig({
        ...process.env,
        OPENAI_AUTH_URL: openAi.url,
        OPENAI_API_URL: openAi.url,
        SECRETS_DIR: secretsDir,
        LOG_LEVEL: 'fatal',
      }),
      { accountId },
    );
    answer();
    expect((await generate()).value).toEqual({ company: 'Nubix Pagos' });
    expect(openAi.refreshes()).toHaveLength(1);
  });
});

describe('Lo que se ve en Cuenta › LLM después de un pedido', () => {
  it.each([
    [429, 'subscription_sharing_usage_limit_exceeded', 'llm_plan_quota_exceeded'],
    [403, 'subscription_sharing_user_not_eligible', 'llm_plan_not_eligible'],
    [403, 'chatpass_v2_scope_not_authorized', 'llm_plan_permission_denied'],
  ])('un %i `%s` queda a la vista hasta que un pedido sale bien', async (code, error, problem) => {
    openAi.reply(openAi.paths.RESPONSES, code, openAiError(error));
    await failed();
    expect((await saved()).lastCheck.problem).toMatchObject({ code: problem });

    answer();
    await generate();
    expect((await saved()).lastCheck.problem).toBeNull();
  });

  it.each([
    [
      'al usar el plan',
      () => openAi.reply(openAi.paths.RESPONSES, 403, openAiError('chatpass_v2_scope_not_authorized')),
    ],
    [
      'al renovar la sesión',
      () => {
        later(HOUR);
        openAi.changeTokenAnswer({ scope: 'openid profile' });
      },
    ],
  ])('si falta el permiso %s, volver a entrar lo pide de nuevo, también después de desconectar', async (_, deny) => {
    const prompt = async () => new URL(await startLogin()).searchParams.get('prompt');
    expect(await prompt()).toBeNull();
    deny();
    await failed();
    openAi.changeTokenAnswer({});

    expect(await prompt()).toBe('consent');
    await disconnect();
    await vi.waitFor(() => expect(openAi.activeRefreshTokens()).toEqual([]));
    expect(await prompt()).toBe('consent');
    await login();
    expect(await prompt()).toBeNull();
  });

  describe.each([
    ['la cuota agotada', 'subscription_sharing_usage_limit_exceeded', 'llm_plan_quota_exceeded'],
    ['un plan que no sirve', 'subscription_sharing_user_not_eligible', 'llm_plan_not_eligible'],
    ['el permiso rechazado', 'chatpass_v2_scope_not_authorized', 'llm_plan_permission_denied'],
  ])('con %s', (_, error, problem) => {
    const check = async (model?: string) =>
      (await api().post('/api/llm/check').send({ provider: 'openai', model }).expect(200)).body.problem;
    const save = async (model: string) =>
      (await api().put('/api/llm/settings').send({ provider: 'openai', model }).expect(200)).body.settings;
    const known = { code: problem };
    beforeEach(async () => {
      openAi.reply(openAi.paths.RESPONSES, 403, openAiError(error));
      await failed();
    });

    it('traer los modelos no alcanza para decir que funciona, un pedido que sale bien sí', async () => {
      expect(await check('gpt-test-large')).toMatchObject(known);
      expect(await check()).toMatchObject(known);
      expect((await save('gpt-test-small')).lastCheck.problem).toMatchObject(known);
      expect((await saved()).lastCheck.problem).toMatchObject(known);

      answer();
      await generate();
      expect(await check('gpt-test-small')).toBeNull();
      expect((await saved()).lastCheck.problem).toBeNull();
    });

    it('otra falla al probar se dice, y no lo tapa', async () => {
      openAi.reply(openAi.paths.MODELS, 503, {});

      expect(await check('gpt-test-large')).toMatchObject({ code: 'llm_unavailable' });
      expect((await saved()).lastCheck.problem).toMatchObject(known);
    });

    it('cambiar de cuenta lo saca', async () => {
      const { body } = await api()
        .post('/api/llm/chatgpt/login')
        .send({ origin: 'http://localhost:3000', newAccount: true });
      await callback(openAi.grant(body.authorizationUrl, { subject: 'user-test-2' }));

      expect((await saved()).lastCheck.problem).toBeNull();
    });
  });

  it('volver a entrar con la misma cuenta no renueva la cuota, y sí el permiso', async () => {
    openAi.reply(openAi.paths.RESPONSES, 429, openAiError('subscription_sharing_usage_limit_exceeded'));
    await failed();
    await login();
    expect((await saved()).lastCheck.problem).toMatchObject({ code: 'llm_plan_quota_exceeded' });

    openAi.reply(openAi.paths.RESPONSES, 403, openAiError('chatpass_v2_scope_not_authorized'));
    await failed();
    await login();
    expect((await saved()).lastCheck.problem).toBeNull();
  });

  it('una falla de ese pedido no: no dice nada de la conexión', async () => {
    openAi.reply(openAi.paths.RESPONSES, 503, {});
    await failed();

    expect((await saved()).lastCheck.problem).toBeNull();
  });
});

describe('Los tokens de ChatGPT', () => {
  it('no salen en ningún log, respuesta, error ni en la base, aunque OpenAI los repita', async () => {
    vi.useRealTimers();
    await disconnect();
    const { accountId } = account;
    await account.app.close();
    const output = captureOutput();
    const anthropic = await startFakeAnthropic();
    account = await startAsNewAccount(
      undefined,
      loadConfig({
        ...process.env,
        OPENAI_AUTH_URL: openAi.url,
        OPENAI_API_URL: openAi.url,
        ANTHROPIC_API_URL: anthropic.url,
        SECRETS_DIR: secretsDir,
        LOG_LEVEL: 'verbose',
      }),
      { accountId },
    );
    openAi.requests.length = 0;
    const responses: string[] = [];
    const send = async (pending: request.Test) => {
      const response = await pending;
      responses.push(JSON.stringify(response.headers) + response.text);
      return response;
    };
    /** Lo que se mandó a OpenAI hasta acá: ahí está todo lo que no puede aparecer en otro lado. */
    const secrets = () => {
      const forms = openAi.requests.flatMap(({ form }) => [
        form.code,
        form.code_verifier,
        form.refresh_token,
        form.token,
      ]);
      const bearers = openAi.requests.map(({ headers }) => headers.authorization?.replace('Bearer ', ''));
      return [...new Set([...forms, ...bearers, ...openAi.activeRefreshTokens()].filter((each) => !!each))] as string[];
    };
    const echo = (path: string, status: number) => {
      const text = secrets().join(' ');
      openAi.reply(path, status, { detail: text, error: { code: text, message: text, param: text }, code: text });
    };
    const states: string[] = [];
    /** La URL de autorización lleva `state` y `nonce`: es la única respuesta que puede. */
    const begin = async () => {
      const { body } = await api().post('/api/llm/chatgpt/login').send({ origin: 'http://localhost:3000' });
      const { searchParams } = new URL(body.authorizationUrl);
      states.push(searchParams.get('state')!, searchParams.get('nonce')!, searchParams.get('code_challenge')!);
      return openAi.grant(body.authorizationUrl);
    };
    const finish = (body: object) => send(api().post('/api/llm/chatgpt/login/callback').send(body));

    const granted = await begin();
    await finish(granted);
    await finish(granted);
    await finish({ ...granted, code: { a: granted.code }, extra: granted.code });
    await send(
      api()
        .post('/api/llm/chatgpt/login/callback')
        .set('Content-Type', 'application/json')
        .send(`{"code":"${granted.code}"`),
    );
    await send(api().get(`/api/llm/chatgpt/login/callback?code=${granted.code}&state=${granted.state}`));
    await send(api().put('/api/llm/settings').send({ provider: 'openai', model: 'gpt-test-large' }));
    await send(api().get('/api/llm/settings'));
    await send(api().get('/api/llm/chatgpt'));
    for (const status of [400, 401, 403, 500]) {
      echo(openAi.paths.RESPONSES, status);
      echo(openAi.paths.TOKEN, status);
      await send(api().post('/api/job-postings/extraction').send({ text: POSTING, today: '2026-12-24' }));
      echo(openAi.paths.MODELS, status);
      await send(api().post('/api/llm/check').send({ provider: 'openai', model: 'gpt-test-large' }));
      echo(openAi.paths.TOKEN, status);
      await finish(await begin());
    }
    openAi.replyStream([{ type: 'error', code: secrets().join(' '), message: secrets().join(' ') }]);
    await send(api().post('/api/job-postings/extraction').send({ text: POSTING, today: '2026-12-24' }));
    const forged = await begin();
    openAi.reply(openAi.paths.TOKEN, 200, {
      access_token: 'secret-access-forged',
      refresh_token: 'secret-refresh-forged',
      id_token: 'secret-id-forged',
      expires_in: 3600,
      scope: 'chatgpt.tokens.use.direct',
    });
    await finish(forged);

    const connection = await account.app
      .get(PrismaService)
      .chatGptConnection.findUniqueOrThrow({ where: { accountId } });
    expect(connection.session).not.toBeNull();
    const stored = JSON.stringify(connection) + Buffer.from(connection.session!).toString('latin1');
    await send(api().delete('/api/llm/chatgpt'));

    const forbidden = [
      ...secrets(),
      ...states,
      'secret-',
      'eyJ',
      'user-test-1',
      'persona@example.com',
      'Persona de Prueba',
    ];
    expect(forbidden.length).toBeGreaterThan(20);
    const places = { responses: responses.join('\n'), logs: output.all(), stored };
    expect(places.logs).toContain('ChatGptLogin');
    expect(places.logs).toContain('LlmClient');
    for (const [place, text] of Object.entries(places)) {
      for (const value of forbidden) expect(text.includes(value), `${place}: ${value.slice(0, 16)}`).toBe(false);
    }
    await anthropic.close();
  });

  it('quedan cifrados con la misma clave maestra que la API key', async () => {
    expect(readdirSync(secretsDir)).toEqual(['master.key']);
    expect(readFileSync(path.join(secretsDir, 'master.key'))).toHaveLength(32);
  });

  it('por defecto van a OpenAI, y no siguen una redirección a otro lado', async () => {
    const { accountId } = account;
    await account.app.close();
    account = await startAsNewAccount(undefined, loadConfig({ ...process.env, SECRETS_DIR: secretsDir }), {
      accountId,
    });
    const fetched = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('sin red en los tests'));

    expect(new URL(await startLogin()).origin).toBe('https://auth.openai.com');
    await failed();
    later(HOUR);
    await failed();

    const calls = fetched.mock.calls.map(([url, init]) => [String(url), init?.redirect]);
    expect(calls).toEqual([
      ['https://api.openai.com/v1/responses', 'error'],
      ['https://auth.openai.com/api/accounts/oauth/token', 'error'],
    ]);
  });
});
