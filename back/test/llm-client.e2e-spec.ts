import { Controller, Module, Post, Body, HttpCode } from '@nestjs/common';
import { IsString } from 'class-validator';
import { subscribe, unsubscribe } from 'node:diagnostics_channel';
import type { Socket } from 'node:net';
import request from 'supertest';
import { CurrentAccount } from '../src/account/index.js';
import { AppModule } from '../src/app.module.js';
import { loadConfig } from '../src/config/index.js';
import { LlmClient, LlmError, LlmModule, LlmValidationError, type LlmRequest } from '../src/llm/index.js';
import { startAsNewAccount, type AccountApp } from './accounts.js';
import { deferred } from './deferred.js';
import { apiError, message, startFakeAnthropic, type FakeAnthropic } from './fake-anthropic.js';
import { FakeLlmClient } from './fake-llm-client.js';
import { captureOutput } from './output.js';

const KEY = 'sk-ant-test-0123456789-not-a-real-key-A1b2';
const POSTING = 'Nubix Pagos busca una persona para el equipo de cobros';

class PostingBody {
  @IsString()
  text: string;
}

function parseCompany(value: unknown): { company: string } {
  const company = (value as { company?: unknown } | null)?.company;
  if (typeof company !== 'string') throw new LlmValidationError('company: tiene que ser un texto');
  return { company };
}

const companyRequest = (accountId: string, input = POSTING): LlmRequest<{ company: string }> => ({
  accountId,
  task: 'probe.company',
  instructions: 'Return the hiring company.',
  input,
  output: {
    schema: {
      type: 'object',
      additionalProperties: false,
      required: ['company'],
      properties: { company: { type: 'string' } },
    },
    parse: parseCompany,
  },
  maxOutputTokens: 1000,
  effort: 'low',
});

/** Un módulo cualquiera que usa el LLM: solo conoce lo que exporta `llm/index.ts`. */
@Controller('probe')
class ProbeController {
  constructor(private readonly llm: LlmClient) {}

  @Post('company')
  @HttpCode(200)
  async company(@CurrentAccount() accountId: string, @Body() { text }: PostingBody) {
    const { value, attempts } = await this.llm.generate(companyRequest(accountId, text));
    return { ...value, attempts };
  }
}

@Module({ imports: [AppModule, LlmModule], controllers: [ProbeController] })
class ProbeModule {}

let account: AccountApp;
const api = () => request(account.app.getHttpServer());
const askCompany = () => api().post('/api/probe/company').send({ text: POSTING });
/** Sin pasar por HTTP, como un trabajo. Devuelve el error. */
const failedGenerate = (change: Partial<LlmRequest<{ company: string }>>) =>
  account.app
    .get(LlmClient)
    .generate({ ...companyRequest(account.accountId), ...change })
    .then(
      () => undefined,
      (error: unknown) => error,
    );
const brokenOutput = {
  schema: {},
  parse: (): never => {
    throw new TypeError('un error de programación');
  },
};

afterEach(async () => {
  vi.restoreAllMocks();
  await account.app.close();
});

describe('Usar el LLM desde otro módulo, con el proveedor falso', () => {
  let llm: FakeLlmClient;

  beforeEach(async () => {
    llm = new FakeLlmClient();
    account = await startAsNewAccount(ProbeModule, undefined, { llm });
  });

  it('devuelve el valor validado', async () => {
    llm.reply('probe.company', { company: 'Nubix Pagos' });

    expect((await askCompany().expect(200)).body).toMatchObject({ company: 'Nubix Pagos' });
    expect(llm.requests).toMatchObject([{ accountId: account.accountId, input: POSTING }]);
  });

  it('una respuesta que no valida es un error, no un dato a medias', async () => {
    llm.reply('probe.company', { company: 7 });

    expect((await askCompany().expect(502)).body.code).toBe('llm_invalid_output');
  });

  it('sin LLM configurado responde con el formato único de error', async () => {
    llm.configured = false;

    const response = await askCompany()
      .expect(409)
      .expect('Content-Type', /problem\+json/);

    expect(response.body).toMatchObject({ status: 409, code: 'llm_not_configured' });
  });

  it('un error del proveedor llega con su código', async () => {
    llm.reply('probe.company', new LlmError('rate_limited'));

    expect((await askCompany()).body.code).toBe('llm_rate_limited');
  });

  it('un error de programación en `parse` se propaga', async () => {
    llm.reply('probe.company', { company: 'Nubix Pagos' });

    expect(await failedGenerate({ output: brokenOutput })).toBeInstanceOf(TypeError);
  });

  it('una respuesta pendiente se puede completar, cancelar o dejar vencer', async () => {
    const { promise, resolve } = deferred<unknown>();
    llm.reply('probe.company', promise);
    const cancel = new AbortController();

    const finished = account.app.get(LlmClient).generate(companyRequest(account.accountId));
    const cancelled = failedGenerate({ signal: cancel.signal });
    const expired = failedGenerate({ timeoutMs: 20 });
    cancel.abort();

    expect(await cancelled).toMatchObject({ code: 'cancelled' });
    expect(await expired).toMatchObject({ code: 'timeout' });
    resolve({ company: 'Nubix Pagos' });
    expect((await finished).value).toEqual({ company: 'Nubix Pagos' });
  });
});

describe('Usar el LLM con Claude', () => {
  let provider: FakeAnthropic;

  beforeEach(async () => {
    provider = await startFakeAnthropic();
    account = await startAsNewAccount(
      ProbeModule,
      loadConfig({ ...process.env, ANTHROPIC_API_URL: provider.url, LOG_LEVEL: 'verbose' }),
    );
  });

  afterEach(() => provider.close());

  async function configure() {
    await api()
      .put('/api/llm/settings')
      .send({ provider: 'anthropic', model: 'claude-test-large', apiKey: KEY })
      .expect(200);
    provider.requests.length = 0;
  }

  it('sin configurar, no le pide nada al proveedor', async () => {
    expect((await askCompany().expect(409)).body.code).toBe('llm_not_configured');
    expect(provider.requests).toEqual([]);
  });

  it('borrar la configuración vuelve a «no configurado»', async () => {
    await configure();
    await api().delete('/api/llm/settings').expect(204);

    expect((await askCompany().expect(409)).body.code).toBe('llm_not_configured');
    expect(provider.requests).toEqual([]);
  });

  it('pide una salida con el esquema, usando el modelo y la key de la cuenta', async () => {
    await configure();
    provider.reply(200, message({ company: 'Nubix Pagos' }));

    expect((await askCompany().expect(200)).body).toEqual({ company: 'Nubix Pagos', attempts: 1 });

    const [sent] = provider.requests;
    expect(sent).toMatchObject({
      method: 'POST',
      path: '/v1/messages',
      body: {
        model: 'claude-test-large',
        max_tokens: 1000,
        system: 'Return the hiring company.',
        output_config: { effort: 'low', format: { type: 'json_schema', schema: { required: ['company'] } } },
      },
    });
    expect(sent.headers.authorization).toBe(`Bearer ${KEY}`);
    expect(JSON.stringify(sent.body.messages)).toContain(POSTING);
  });

  it.each([
    ['no valida', message({ company: 7 }), 'company: tiene que ser un texto'],
    ['no es JSON', message('Nubix'), 'JSON'],
    ['no cumplió el esquema', message('', { stop_reason: 'schema_enforcement_failed', content: [] }), 'schema'],
  ])('si la respuesta %s, reintenta una vez y le dice al modelo qué estuvo mal', async (_, wrong, reason) => {
    await configure();
    provider.reply(200, wrong);
    provider.reply(200, message({ company: 'Nubix Pagos' }));

    expect((await askCompany().expect(200)).body).toEqual({ company: 'Nubix Pagos', attempts: 2 });
    expect(JSON.stringify(provider.requests[1].body.messages)).toContain(reason);
  });

  it('si tampoco valida la segunda, corta', async () => {
    await configure();
    provider.reply(200, message({ company: 7 }));
    provider.reply(200, message({ company: 8 }));

    expect((await askCompany().expect(502)).body.code).toBe('llm_invalid_output');
    expect(provider.requests).toHaveLength(2);
  });

  it.each([
    ['refusal', 'llm_refused'],
    ['max_tokens', 'llm_output_truncated'],
    ['model_context_window_exceeded', 'llm_context_exceeded'],
  ])('si el modelo corta con %s, no usa la respuesta', async (stop_reason, code) => {
    await configure();
    provider.reply(200, message({ company: 'Nubix Pagos' }, { stop_reason }));

    const output = captureOutput();

    expect((await askCompany()).body.code).toBe(code);
    // Se cobró igual: el log tiene que decir cuánto.
    expect(output.records()).toContainEqual(
      expect.objectContaining({ context: 'LlmClient', result: code.slice(4), inputTokens: 120, outputTokens: 30 }),
    );
  });

  it.each([
    [400, 'prompt is too long: 1200000 tokens > 1000000 maximum', 'invalid_request_error'],
    [413, 'Request exceeds the maximum size', 'request_too_large'],
  ])('si el pedido no entra en el modelo (%i), lo dice', async (status, text, type) => {
    await configure();
    provider.reply(status, apiError(type, text));

    expect((await askCompany()).body.code).toBe('llm_context_exceeded');
  });

  it('una sobrecarga momentánea se reintenta sola', async () => {
    await configure();
    provider.reply(529, apiError('overloaded_error', 'Overloaded'));
    provider.reply(200, message({ company: 'Nubix Pagos' }));

    await askCompany().expect(200);
  });

  it('un error de programación en `parse` se propaga sin gastar otra llamada, y queda en el log', async () => {
    await configure();
    const output = captureOutput();
    provider.reply(200, message({ company: 'Nubix Pagos' }));

    expect(await failedGenerate({ output: brokenOutput })).toBeInstanceOf(TypeError);

    expect(provider.requests).toHaveLength(1);
    expect(output.records()).toContainEqual(
      expect.objectContaining({ context: 'LlmClient', level: 'error', result: 'internal_error', inputTokens: 120 }),
    );
  });

  describe('cancelar y poner un tiempo máximo', () => {
    const waiting = [
      ['el proveedor no contesta', () => provider.hang()],
      ['la respuesta llega por la mitad', () => provider.reply(200, message({ company: 'Nubix' }), { cut: true })],
      [
        'espera para reintentar',
        () => provider.reply(529, apiError('overloaded_error', 'Overloaded'), { headers: { 'retry-after': '3600' } }),
      ],
    ] as const;

    beforeEach(configure);

    it.each(waiting)('se puede cancelar mientras %s', async (_, wait) => {
      wait();
      const cancel = new AbortController();
      const failure = failedGenerate({ signal: cancel.signal });
      await vi.waitFor(() => expect(provider.requests).toHaveLength(1));
      await new Promise((resolve) => setTimeout(resolve, 50));
      cancel.abort();

      expect(await failure).toMatchObject({ code: 'cancelled' });
      expect(provider.requests).toHaveLength(1);
    });

    it.each(waiting)('`timeoutMs` corta mientras %s', async (_, wait) => {
      wait();

      expect(await failedGenerate({ timeoutMs: 200 })).toMatchObject({ code: 'timeout', retryable: true });
      expect(provider.requests).toHaveLength(1);
    });

    it('`timeoutMs` es para todo el pedido, incluido el reintento por una salida que no valida', async () => {
      provider.reply(200, message({ company: 7 }));
      provider.hang();

      expect(await failedGenerate({ timeoutMs: 300 })).toMatchObject({ code: 'timeout' });
      expect(provider.requests).toHaveLength(2);
    });

    it('un `AbortSignal.timeout` de quien llama también es `timeout`', async () => {
      provider.hang();

      expect(await failedGenerate({ signal: AbortSignal.timeout(200) })).toMatchObject({ code: 'timeout' });
    });
  });

  it('registra cada llamada con proveedor, modelo, duración y resultado, sin el contenido', async () => {
    await configure();
    const output = captureOutput();
    provider.reply(200, message({ company: 'Nubix Pagos' }));
    provider.reply(400, apiError('invalid_request_error', `eco: ${POSTING}`));

    await askCompany().expect(200);
    await askCompany().expect(502);

    const calls = output.records().filter((record) => record.context === 'LlmClient');
    expect(calls).toEqual([
      expect.objectContaining({
        level: 'log',
        task: 'probe.company',
        provider: 'anthropic',
        model: 'claude-test-large',
        durationMs: expect.any(Number),
        result: 'ok',
        inputTokens: 120,
        outputTokens: 30,
      }),
      expect.objectContaining({
        level: 'warn',
        task: 'probe.company',
        result: 'provider_error',
        providerStatus: 400,
        providerCode: 'invalid_request_error',
      }),
    ]);
    expect(output.all()).not.toContain('Nubix');
  });

  it('la API key no sale en ningún log, respuesta ni error, aunque el proveedor la repita', async () => {
    const output = captureOutput();
    const responses: string[] = [];
    const send = async (pending: request.Test) => {
      const response = await pending;
      responses.push(JSON.stringify(response.headers) + response.text);
    };
    const settings = { provider: 'anthropic', model: 'claude-test-large', apiKey: KEY };
    const echo = [
      () => provider.reply(401, apiError('authentication_error', `invalid x-api-key: ${KEY}`)),
      () => provider.reply(400, apiError(`tipo ${KEY}`, KEY, { error_code: KEY })),
      () => provider.reply(400, KEY),
    ];

    await send(api().put('/api/llm/settings').send(settings));
    await send(api().get('/api/llm/settings'));
    for (const failWithKey of echo) {
      failWithKey();
      await send(api().post('/api/llm/check').send(settings));
      failWithKey();
      await send(askCompany());
      failWithKey();
      await send(api().put('/api/llm/settings').send(settings));
    }
    await send(
      api()
        .put('/api/llm/settings')
        .send({ ...settings, apiKey: `${KEY} con\nespacios` }),
    );
    await send(
      api()
        .put('/api/llm/settings')
        .send({ ...settings, model: { apiKey: KEY }, extra: KEY }),
    );
    await send(api().put('/api/llm/settings').set('Content-Type', 'application/json').send(`{"apiKey":"${KEY}"`));
    await provider.close();
    await send(api().post('/api/llm/check').send(settings));

    expect(responses).toHaveLength(15);
    // Un pedazo de la key alcanza para detectar una copia recortada; los 4 últimos caracteres sí se muestran.
    const fragment = KEY.slice(0, 24);
    expect(responses.join('\n')).not.toContain(fragment);
    expect(output.all()).toContain('LlmClient');
    expect(output.all()).not.toContain(fragment);
    expect(output.all()).not.toContain('A1b2');
  });

  it('el único pedido hacia afuera es al proveedor configurado', async () => {
    await account.app.listen(0, '127.0.0.1');
    const targets = new Set<string>();
    const onSocket = (event: unknown) => {
      const { socket } = event as { socket: Socket };
      socket.once('connect', () =>
        targets.add(`${socket.remoteAddress?.replace('::1', '127.0.0.1')}:${socket.remotePort}`),
      );
    };
    subscribe('net.client.socket', onSocket);
    try {
      await configure();
      provider.reply(200, message({ company: 'Nubix Pagos' }));
      await askCompany().expect(200);
      await api().post('/api/llm/check').send({ provider: 'anthropic' }).expect(200);
      await api().delete('/api/llm/settings').expect(204);
    } finally {
      unsubscribe('net.client.socket', onSocket);
    }

    const local = [new URL(await account.app.getUrl()).port, new URL(process.env.DATABASE_URL!).port || '5432'];
    const outside = [...targets].filter((target) => !local.some((port) => target === `127.0.0.1:${port}`));
    expect(outside).toEqual([`127.0.0.1:${provider.port}`]);
  });

  it('por defecto el proveedor es la API de Claude, y no sigue una redirección a otro lado', async () => {
    await account.app.close();
    account = await startAsNewAccount(ProbeModule);
    const fetched = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('sin red en los tests'));

    await api().post('/api/llm/check').send({ provider: 'anthropic', apiKey: KEY }).expect(200);

    expect(fetched).toHaveBeenCalledOnce();
    const [url, init] = fetched.mock.calls[0];
    expect(new URL(String(url)).origin).toBe('https://api.anthropic.com');
    expect(init?.redirect).toBe('error');
  });
});
