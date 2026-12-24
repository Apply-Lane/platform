import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { createHash, randomUUID } from 'node:crypto';
import { createServer, type IncomingHttpHeaders, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { deferred } from './deferred.js';

const PLAN_SCOPE = 'openid profile email offline_access resource.invoke chatgpt.tokens.use.direct';
const RESOURCE = 'https://api.openai.com/v1';
const TOKEN = '/api/accounts/oauth/token';
const REVOKE = '/api/accounts/oauth/revoke';
const MODELS = '/v1/models';
const RESPONSES = '/v1/responses';

/** Los que la documentación da como no soportados con el uso del plan. */
const UNSUPPORTED = [
  'background',
  'conversation',
  'max_output_tokens',
  'max_tool_calls',
  'metadata',
  'moderation',
  'multi_agent',
  'prompt',
  'prompt_cache_retention',
  'safety_identifier',
  'temperature',
  'top_logprobs',
  'top_p',
  'truncation',
  'user',
  'previous_response_id',
];

export interface OpenAiRequest {
  method: string;
  path: string;
  headers: IncomingHttpHeaders;
  form: Record<string, string>;
  body: Record<string, unknown>;
}

type Handler = (request: OpenAiRequest, response: ServerResponse) => unknown;

interface Code {
  clientId: string;
  subject: string;
  scope: string;
  url: URLSearchParams;
  claims: object;
}

interface Tokens {
  clientId: string;
  access: string;
  refresh: string;
  scope: string;
}

export interface Grant {
  /** La cuenta de ChatGPT que elige el usuario. */
  subject?: string;
  scope?: string;
  /** El cliente que da en un registro nuevo. */
  clientId?: string;
  /** Reemplaza datos del ID token, para probar uno inválido. */
  claims?: object;
}

export const chatGptModel = (slug: string, display_name: string, visibility = 'list') => ({
  slug,
  display_name,
  visibility,
});
export const CHATGPT_MODELS = [
  chatGptModel('gpt-test-large', 'GPT Prueba Grande'),
  chatGptModel('gpt-test-small', 'GPT Prueba Chico'),
  chatGptModel('gpt-test-hidden', 'GPT Prueba Oculto', 'hide'),
];

const json = (response: ServerResponse, status: number, body: unknown) =>
  response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));

export const openAiError = (code: string, message = 'Error de prueba', param: string | null = null) => ({
  error: { code, message, param, type: 'invalid_request_error' },
});

/** Los eventos de una respuesta que termina bien, con el texto en varios pedazos. */
export function completion(value: unknown, usage = { input_tokens: 90, output_tokens: 20 }): object[] {
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  const pieces = text.match(/[\s\S]{1,7}/g) ?? [];
  return [
    { type: 'response.created', response: { id: 'resp_test', status: 'in_progress' } },
    ...pieces.map((delta) => ({ type: 'response.output_text.delta', delta })),
    { type: 'response.completed', response: { id: 'resp_test', status: 'completed', usage } },
  ];
}

/**
 * Un servidor local que contesta como OpenAI: inicio de sesión, renovación que rota, revocación, modelos y respuestas
 * con stream. Es estricto: un pedido que OpenAI rechazaría, acá también falla.
 */
export async function startFakeOpenAi() {
  const requests: OpenAiRequest[] = [];
  const overrides = new Map<string, Handler[]>();
  const codes = new Map<string, Code>();
  const usedRefresh = new Set<string>();
  /** Lo que el usuario le permitió a cada cliente ya registrado. */
  const consents = new Map<string, string>();
  const sessions = new Set<Tokens>();
  const { privateKey, publicKey } = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'test-key', alg: 'RS256', use: 'sig' };
  let models: object[] = CHATGPT_MODELS;
  let expiresIn = 3600;
  let tokenChange: object = {};
  let origin = '';

  /** Con forma de token de verdad y un texto reconocible: el test de fugas lo busca. */
  const secret = (kind: string) => `secret-${kind}-${randomUUID()}`;

  function issue({ clientId, scope }: Pick<Tokens, 'clientId' | 'scope'>): Tokens {
    const tokens = { clientId, scope, access: secret('access'), refresh: secret('refresh') };
    sessions.add(tokens);
    return tokens;
  }

  const tokenBody = ({ access, refresh, scope }: Tokens, extra: object = {}) => ({
    access_token: access,
    refresh_token: refresh,
    token_type: 'Bearer',
    expires_in: expiresIn,
    scope,
    ...extra,
    ...tokenChange,
  });

  async function exchange({ form }: OpenAiRequest, response: ServerResponse) {
    if (form.resource !== RESOURCE) return json(response, 400, { error: 'invalid_target' });
    if (form.grant_type === 'refresh_token') {
      if ('scope' in form) return json(response, 400, { error: 'invalid_scope' });
      if (usedRefresh.has(form.refresh_token)) return json(response, 400, openAiError('refresh_token_reused'));
      const current = [...sessions].find(({ refresh }) => refresh === form.refresh_token);
      if (!current || current.clientId !== form.client_id) return json(response, 400, { error: 'invalid_grant' });
      usedRefresh.add(current.refresh);
      sessions.delete(current);
      return json(response, 200, tokenBody(issue(current)));
    }
    const code = codes.get(form.code);
    codes.delete(form.code);
    const challenge = createHash('sha256')
      .update(form.code_verifier ?? '')
      .digest('base64url');
    if (
      !code ||
      code.clientId !== form.client_id ||
      code.url.get('redirect_uri') !== form.redirect_uri ||
      code.url.get('code_challenge') !== challenge
    ) {
      return json(response, 400, { error: 'invalid_grant' });
    }
    const id_token = await new SignJWT({
      nonce: code.url.get('nonce'),
      email: 'persona@example.com',
      name: 'Persona de Prueba',
      iss: origin,
      aud: code.clientId,
      sub: code.subject,
      exp: Math.floor(Date.now() / 1000) + 3600,
      ...code.claims,
    })
      .setProtectedHeader({ alg: 'RS256', kid: 'test-key' })
      .setIssuedAt()
      .sign(privateKey);
    return json(response, 200, tokenBody(issue(code), { id_token }));
  }

  function authorized({ headers }: OpenAiRequest, response: ServerResponse) {
    const access = headers.authorization?.replace('Bearer ', '');
    if ([...sessions].some((each) => each.access === access)) return true;
    json(response, 401, { detail: `Token inválido: ${access}` });
    return false;
  }

  const handlers: Record<string, Handler> = {
    '/.well-known/openid-configuration': (_, response) =>
      json(response, 200, { issuer: origin, revocation_endpoint: `${origin}${REVOKE}` }),
    '/.well-known/jwks.json': (_, response) => json(response, 200, { keys: [jwk] }),
    [TOKEN]: exchange,
    [REVOKE]: ({ form }, response) => {
      for (const each of sessions) if (each.refresh === form.token) sessions.delete(each);
      response.writeHead(200).end();
    },
    [MODELS]: (request, response) => {
      if (authorized(request, response)) json(response, 200, { models });
    },
    [RESPONSES]: (request, response) => {
      if (!authorized(request, response)) return;
      stream(completion({}))(request, response);
    },
  };

  const server = createServer(async (incoming, response) => {
    let raw = '';
    for await (const chunk of incoming) raw += chunk;
    const [path] = (incoming.url ?? '').split('?');
    const isForm = incoming.headers['content-type']?.startsWith('application/x-www-form-urlencoded');
    const request: OpenAiRequest = {
      method: incoming.method ?? '',
      path,
      headers: incoming.headers,
      form: isForm ? Object.fromEntries(new URLSearchParams(raw)) : {},
      body: raw && !isForm ? JSON.parse(raw) : {},
    };
    requests.push(request);
    if (path === RESPONSES) {
      const wrong = UNSUPPORTED.find((field) => field in request.body);
      if (wrong || request.body.store !== false || request.body.stream !== true) {
        const code = 'subscription_sharing_unsupported_capability';
        return json(response, 400, openAiError(code, 'No soportado', wrong ?? 'store'));
      }
    }
    const handler = overrides.get(path)?.shift() ?? handlers[path];
    if (!handler) return json(response, 404, {});
    await handler(request, response);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  origin = `http://127.0.0.1:${port}`;

  const override = (path: string, ...next: Handler[]) =>
    void overrides.set(path, [...(overrides.get(path) ?? []), ...next]);

  return {
    port,
    url: origin,
    paths: { TOKEN, REVOKE, MODELS, RESPONSES },
    requests,
    to: (path: string) => requests.filter((request) => request.path === path),
    refreshes: () => requests.filter(({ form }) => form.grant_type === 'refresh_token'),
    /**
     * Lo que vuelve en el callback si el usuario acepta. A un cliente ya registrado le vuelve a preguntar solo con
     * `prompt=consent`: si no, le da lo mismo que la primera vez.
     */
    grant(
      authorizationUrl: string,
      { subject = 'user-test-1', scope = PLAN_SCOPE, clientId: issued, claims = {} }: Grant = {},
    ) {
      const url = new URL(authorizationUrl).searchParams;
      const asked = url.get('client_id')!;
      const isNew = asked === 'dynamic_agent_client';
      const clientId = isNew ? (issued ?? `oaiapp_${randomUUID().replaceAll('-', '')}`) : asked;
      const asksAgain = isNew || url.get('prompt') === 'consent';
      const granted = asksAgain ? scope : (consents.get(clientId) ?? scope);
      consents.set(clientId, granted);
      const code = secret('code');
      codes.set(code, { clientId, subject, scope: granted, url, claims });
      return { code, state: url.get('state')!, iss: origin, ...(isNew && { clientId }) };
    },
    /** La próxima respuesta de esa ruta. */
    reply: (path: string, status: number, body: unknown) =>
      override(path, (_, response) => json(response, status, body)),
    /** Lo mismo, recién cuando se llama a la función que devuelve. */
    holdReply(path: string, status: number, body: unknown) {
      const { promise, resolve } = deferred<void>();
      override(path, (_, response) => void promise.then(() => json(response, status, body)));
      return () => resolve();
    },
    /** Los eventos de la próxima respuesta del modelo. */
    replyStream: (events: object[], options?: { end: boolean }) => override(RESPONSES, stream(events, options)),
    /** Un stream que no termina nunca, con el mismo pedazo una y otra vez. Devuelve cuántos bytes salieron. */
    replyForever(start: string, piece: string) {
      let sent = 0;
      override(RESPONSES, (_, response) => {
        response.writeHead(200, { 'content-type': 'text/event-stream' }).write(start);
        const pump = () => {
          while (!response.destroyed) {
            sent += piece.length;
            if (!response.write(piece)) return void response.once('drain', pump);
          }
        };
        pump();
      });
      return () => sent;
    },
    /** Contesta como siempre, pero recién cuando se llama a la función que devuelve. */
    hold(path: string) {
      const { promise, resolve } = deferred<void>();
      override(path, async (request, response) => {
        await promise;
        await handlers[path](request, response);
      });
      return () => resolve();
    },
    /** Hace lo suyo enseguida, pero la respuesta llega recién cuando se llama a la función que devuelve. */
    holdAnswer(path: string) {
      const { promise, resolve } = deferred<void>();
      override(path, async (request, response) => {
        const end = response.end.bind(response);
        response.end = ((body: string) => (void promise.then(() => end(body)), response)) as typeof response.end;
        await handlers[path](request, response);
      });
      return () => resolve();
    },
    hang: (path: string, onClose = () => {}) => override(path, (_, response) => void response.once('close', onClose)),
    cut: (path: string, times = 1) =>
      override(
        path,
        ...Array.from({ length: times }, () => (_: OpenAiRequest, response: ServerResponse) => {
          response.destroy();
        }),
      ),
    setModels: (next: object[]) => void (models = next),
    /** Da tokens que valen, con otra forma: `undefined` saca un campo. */
    changeTokenAnswer: (change: object) => void (tokenChange = change),
    expireTokensIn: (seconds: number) => void (expiresIn = seconds),
    /** Los tokens de acceso dejan de servir y el de renovación no, como cuando vencen antes de lo que dijeron. */
    rejectAccessTokens: () => {
      for (const each of sessions) each.access = secret('unknown');
    },
    /** El usuario desconectó la app desde los ajustes de ChatGPT. */
    revokeAll: () => sessions.clear(),
    activeRefreshTokens: () => [...sessions].map(({ refresh }) => refresh),
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}

function stream(events: object[], { end = true } = {}): Handler {
  return (_, response) => {
    response.writeHead(200, { 'content-type': 'text/event-stream' });
    for (const event of events) {
      response.write(`event: ${(event as { type: string }).type}\ndata: ${JSON.stringify(event)}\n\n`);
    }
    if (end) response.end();
  };
}

export type FakeOpenAi = Awaited<ReturnType<typeof startFakeOpenAi>>;
