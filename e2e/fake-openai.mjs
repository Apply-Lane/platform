// OpenAI para los recorridos: la página donde se entra con ChatGPT, los tokens, los modelos y las respuestas con stream.
// Así ningún test llama a OpenAI de verdad ni usa la cuenta de nadie.
import { createHash, generateKeyPairSync, randomUUID, sign } from 'node:crypto';
import { createServer } from 'node:http';
import { extraction } from './fake-extraction.mjs';

const PORT = Number(process.env.PORT ?? 4011);
const HOST = process.env.HOST ?? '127.0.0.1';
const ORIGIN = `http://127.0.0.1:${PORT}`;
const PLAN = 'chatgpt.tokens.use.direct';
const MODELS = [
  { slug: 'gpt-test-large', display_name: 'GPT Prueba Grande', visibility: 'list' },
  { slug: 'gpt-test-small', display_name: 'GPT Prueba Chico', visibility: 'list' },
  { slug: 'gpt-test-hidden', display_name: 'GPT Prueba Oculto', visibility: 'hide' },
];

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const codes = new Map();
/** Lo que se le permitió a cada cliente. Ya registrado, OpenAI vuelve a preguntar solo con `prompt=consent`. */
const consents = new Map();
let sessions = [];
/** `ok`, `quota` (el plan llegó a su límite) o `ineligible` (el plan no sirve). Lo cambia el test. */
let mode = 'ok';

const json = (response, status, body) =>
  response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
const fail = (response, status, code) => json(response, status, { error: { code, message: code, param: null } });
const base64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

function idToken({ clientId, subject, nonce }) {
  const now = Math.floor(Date.now() / 1000);
  const claims = { iss: ORIGIN, aud: clientId, sub: subject, nonce, iat: now, exp: now + 3600 };
  const content = `${base64({ alg: 'RS256', kid: 'e2e' })}.${base64(claims)}`;
  return `${content}.${sign('sha256', Buffer.from(content), privateKey).toString('base64url')}`;
}

function openSession({ clientId, scope }) {
  const session = { clientId, scope, access: `e2e-access-${randomUUID()}`, refresh: `e2e-refresh-${randomUUID()}` };
  sessions.push(session);
  const { access: access_token, refresh: refresh_token } = session;
  return { access_token, refresh_token, scope, token_type: 'Bearer', expires_in: 3600 };
}

const CHOICES = {
  accept: 'Entrar y compartir el plan',
  no_plan: 'Entrar sin compartir el plan',
  other: 'Entrar con otra cuenta',
  cancel: 'Cancelar',
};

function authorizePage(url, response) {
  const links = Object.entries(CHOICES).map(([choice, text]) => {
    const href = `/choose?${new URLSearchParams({ ...Object.fromEntries(url.searchParams), choice })}`;
    return `<p><a href="${href.replaceAll('&', '&amp;')}">${text}</a></p>`;
  });
  response
    .writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    .end(
      `<!doctype html><html lang="es"><link rel="icon" href="data:,"><title>ChatGPT de prueba</title><h1>ChatGPT de prueba</h1>${links.join('')}</html>`,
    );
}

function choose({ searchParams }, response) {
  const asked = Object.fromEntries(searchParams);
  const back = new URL(asked.redirect_uri);
  back.searchParams.set('state', asked.state);
  back.searchParams.set('iss', ORIGIN);
  if (asked.choice === 'cancel') back.searchParams.set('error', 'access_denied');
  else {
    const isNew = asked.client_id === 'dynamic_agent_client';
    const clientId = isNew ? `oaiapp_${randomUUID().replaceAll('-', '')}` : asked.client_id;
    const code = `e2e-code-${randomUUID()}`;
    const asksAgain = !consents.has(clientId) || asked.prompt === 'consent';
    const chosen = asked.choice === 'no_plan' ? 'openid' : asked.scope;
    const scope = asksAgain ? chosen : consents.get(clientId);
    consents.set(clientId, scope);
    const subject = asked.choice === 'other' ? 'user-other' : 'user-e2e';
    codes.set(code, { ...asked, clientId, scope, subject });
    back.searchParams.set('code', code);
    if (isNew) back.searchParams.set('client_id', clientId);
  }
  response.writeHead(302, { location: back.href }).end();
}

function token(form, response) {
  if (form.grant_type === 'refresh_token') {
    const session = sessions.find(({ refresh }) => refresh === form.refresh_token);
    if (!session) return json(response, 400, { error: 'invalid_grant' });
    sessions = sessions.filter((each) => each !== session);
    return json(response, 200, openSession(session));
  }
  const code = codes.get(form.code);
  codes.delete(form.code);
  const challenge = createHash('sha256')
    .update(form.code_verifier ?? '')
    .digest('base64url');
  if (
    code?.code_challenge !== challenge ||
    code.redirect_uri !== form.redirect_uri ||
    code.clientId !== form.client_id
  ) {
    return json(response, 400, { error: 'invalid_grant' });
  }
  json(response, 200, { ...openSession(code), id_token: idToken(code) });
}

function answer({ input }, response) {
  if (mode === 'quota') return fail(response, 429, 'subscription_sharing_usage_limit_exceeded');
  if (mode === 'ineligible') return fail(response, 403, 'subscription_sharing_user_not_eligible');
  const delta = JSON.stringify(extraction(JSON.stringify(input.map(({ content }) => content)).replaceAll('\\n', '\n')));
  const usage = { input_tokens: 120, output_tokens: 30 };
  response.writeHead(200, { 'content-type': 'text/event-stream' });
  for (const event of [
    { type: 'response.output_text.delta', delta },
    { type: 'response.completed', response: { id: 'resp_e2e', status: 'completed', usage } },
  ]) {
    response.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
  }
  response.end();
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url, ORIGIN);
  let body = '';
  for await (const chunk of request) body += chunk;
  const form = Object.fromEntries(new URLSearchParams(body));
  switch (url.pathname) {
    case '/api/accounts/authorize':
      return authorizePage(url, response);
    case '/choose':
      return choose(url, response);
    case '/.well-known/openid-configuration':
      return json(response, 200, { issuer: ORIGIN, revocation_endpoint: `${ORIGIN}/api/accounts/oauth/revoke` });
    case '/.well-known/jwks.json':
      return json(response, 200, {
        keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'e2e', alg: 'RS256', use: 'sig' }],
      });
    case '/api/accounts/oauth/token':
      return token(form, response);
    case '/api/accounts/oauth/revoke':
      sessions = sessions.filter(({ refresh }) => refresh !== form.token);
      return response.writeHead(200).end();
    // Lo que sigue es para los tests, no de OpenAI.
    case '/e2e/mode':
      mode = url.searchParams.get('mode');
      return json(response, 200, {});
    case '/e2e/expire':
      sessions = [];
      return json(response, 200, {});
    // El usuario sacó la app de los ajustes de ChatGPT: la próxima vez le vuelve a preguntar.
    case '/e2e/forget':
      consents.clear();
      return json(response, 200, {});
    case '/e2e/sessions':
      return json(response, 200, sessions.length);
  }
  const access = request.headers.authorization?.replace('Bearer ', '');
  if (!sessions.some((session) => session.access === access && session.scope.includes(PLAN))) {
    return json(response, 401, { detail: 'Token inválido' });
  }
  if (url.pathname === '/v1/models') return json(response, 200, { models: MODELS });
  if (url.pathname === '/v1/responses') return answer(JSON.parse(body), response);
  json(response, 404, {});
});
server.listen(PORT, HOST);
