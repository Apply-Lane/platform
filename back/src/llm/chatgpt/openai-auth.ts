import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { createLocalJWKSet, jwtVerify, type JSONWebKeySet } from 'jose';
import { createHash } from 'node:crypto';
import { AppConfig, DEFAULT_OPENAI_API_URL, DEFAULT_OPENAI_AUTH_URL } from '../../config/index.js';
import { LlmError, providerDetail } from '../llm-error.js';

/** Con este valor se pide un registro nuevo. OpenAI contesta el cliente que se usa de ahí en más. */
export const NEW_CLIENT = 'dynamic_agent_client';
const APP_NAME = 'Apply Lane';
const RESOURCE = 'https://api.openai.com/v1';
const PLAN_SCOPE = 'chatgpt.tokens.use.direct';
const SCOPES = `openid profile email offline_access resource.invoke ${PLAN_SCOPE}`;

const TIMEOUT_MS = 10_000;
/** Si vence, no se sabe si OpenAI ya cambió el token de renovación: conviene esperar. */
const REFRESH_TIMEOUT_MS = 30_000;
/** En segundos, si OpenAI no lo dice. */
const DEFAULT_EXPIRES_IN = 3600;
const REVOKE_ATTEMPTS = 3;
const REVOKE_WAIT_MS = 300;

/** La sesión renovada ya no tiene el permiso para usar el plan. */
export const PLAN_SCOPE_MISSING = 'plan_scope_missing';
/** OpenAI ya no conoce el registro: hay que hacer otro. */
export const UNKNOWN_CLIENT = 'invalid_client';

/** Los que dicen que la sesión terminó. Cualquier otra falla puede ser pasajera. */
const TERMINAL = [
  'invalid_grant',
  'invalid_refresh_token',
  'token_expired',
  'refresh_token_expired',
  'refresh_token_invalidated',
  'refresh_token_reused',
  UNKNOWN_CLIENT,
  PLAN_SCOPE_MISSING,
];

export interface ChatGptSession {
  clientId: string;
  accessToken: string;
  refreshToken: string;
  /** En milisegundos, según el reloj de esta máquina. */
  expiresAt: number;
}

export interface AuthorizationRequest {
  clientId: string | null;
  askConsent: boolean;
  hostId: string;
  redirectUri: string;
  state: string;
  nonce: string;
  codeVerifier: string;
}

/** Lo que hace falta para dar de baja una sesión. */
export type SessionToken = Pick<ChatGptSession, 'clientId' | 'refreshToken'>;

export interface NewSession {
  /** `null` si la respuesta vino incompleta. */
  session: ChatGptSession | null;
  idToken: string | null;
  /** Lo que hay que dar de baja si la sesión no se usa, aunque la respuesta haya venido incompleta. */
  issued: SessionToken | null;
  sharesPlan: boolean;
}

interface TokenResponse {
  access_token?: unknown;
  refresh_token?: unknown;
  id_token?: unknown;
  expires_in?: unknown;
  scope?: unknown;
}

/** El inicio de sesión de OpenAI. Todo lo que tira es un `LlmError`, sin nada de lo que mandó o recibió. */
@Injectable()
export class OpenAiAuth implements OnModuleInit {
  private readonly logger = new Logger('OpenAiAuth');
  private readonly baseUrl: string;
  /** El emisor de los ID tokens. */
  private readonly origin: string;

  constructor(private readonly config: AppConfig) {
    this.origin = new URL(config.openAiAuthUrl).origin;
    this.baseUrl = config.openAiAuthUrl.replace(/\/+$/, '');
  }

  onModuleInit() {
    const targets = [
      ['OPENAI_AUTH_URL', this.config.openAiAuthUrl, DEFAULT_OPENAI_AUTH_URL],
      ['OPENAI_API_URL', this.config.openAiApiUrl, DEFAULT_OPENAI_API_URL],
    ];
    for (const [variable, url, expected] of targets) {
      const { origin } = new URL(url);
      if (origin === expected) continue;
      this.logger.warn(`${variable} cambia a dónde va la sesión de ChatGPT: no es OpenAI`, { origin });
    }
  }

  authorizationUrl({
    clientId,
    askConsent,
    hostId,
    redirectUri,
    state,
    nonce,
    codeVerifier,
  }: AuthorizationRequest): string {
    const query = new URLSearchParams({
      client_id: clientId ?? NEW_CLIENT,
      ...(clientId === null && { agent_name_hint: APP_NAME }),
      ...(askConsent && { prompt: 'consent' }),
      ext_agent_host_id: `urn:uuid:${hostId}`,
      response_type: 'code',
      redirect_uri: redirectUri,
      scope: SCOPES,
      resource: RESOURCE,
      state,
      nonce,
      code_challenge_method: 'S256',
      code_challenge: createHash('sha256').update(codeVerifier).digest('base64url'),
    });
    return `${this.baseUrl}/api/accounts/authorize?${query}`;
  }

  isIssuer(issuer: string): boolean {
    return URL.canParse(issuer) && new URL(issuer).origin === this.origin;
  }

  async exchange(
    code: string,
    { clientId, codeVerifier, redirectUri }: { clientId: string; codeVerifier: string; redirectUri: string },
  ): Promise<NewSession> {
    const tokens = await this.requestToken(
      {
        grant_type: 'authorization_code',
        client_id: clientId,
        code,
        code_verifier: codeVerifier,
        redirect_uri: redirectUri,
      },
      TIMEOUT_MS,
    );
    const { id_token: idToken, refresh_token: refreshToken } = tokens;
    return {
      session: toSession(clientId, tokens),
      idToken: typeof idToken === 'string' ? idToken : null,
      issued: typeof refreshToken === 'string' ? { clientId, refreshToken } : null,
      sharesPlan: sharesPlan(tokens.scope),
    };
  }

  /** Tira `session_expired` si hay que volver a entrar. `endsSession` dice si ya es seguro que terminó. */
  async refresh({ clientId, refreshToken }: ChatGptSession): Promise<ChatGptSession> {
    const tokens = await this.requestToken(
      { grant_type: 'refresh_token', client_id: clientId, refresh_token: refreshToken },
      REFRESH_TIMEOUT_MS,
    );
    const session = toSession(clientId, { ...tokens, refresh_token: tokens.refresh_token ?? refreshToken });
    if (!sharesPlan(tokens.scope)) {
      if (session) void this.revoke(session);
      throw new LlmError('session_expired', { code: PLAN_SCOPE_MISSING });
    }
    if (!session) throw new LlmError('provider_error', { code: 'incomplete_session' });
    return session;
  }

  /** Quién entró: el identificador de su cuenta de ChatGPT. No se guarda el email ni el nombre. */
  async verifyIdToken(idToken: string, { clientId, nonce }: { clientId: string; nonce: string }): Promise<string> {
    const response = await this.send('/.well-known/jwks.json');
    if (!response.ok) throw new LlmError('unavailable', { status: response.status });
    const keys = (await readJson(response)) as JSONWebKeySet;
    try {
      const { payload } = await jwtVerify(idToken, createLocalJWKSet(keys), {
        issuer: this.origin,
        audience: clientId,
        algorithms: ['RS256'],
        requiredClaims: ['exp', 'sub'],
        clockTolerance: '1 minute',
      });
      if (payload.nonce === nonce && payload.sub) return payload.sub;
    } catch {
      // El error de `jose` lleva los datos del token: no sale de acá.
    }
    throw new LlmError('provider_error', { code: 'invalid_id_token' });
  }

  /** Le pide a OpenAI que dé de baja la sesión. Nunca tira: devuelve si lo confirmó. */
  async revoke({ clientId, refreshToken }: SessionToken): Promise<boolean> {
    for (let attempt = 1; ; attempt++) {
      try {
        const endpoint = await this.revocationEndpoint();
        const form = { token: refreshToken, token_type_hint: 'refresh_token', client_id: clientId };
        const response = await this.send(endpoint, form);
        if (response.ok) return true;
        if (response.status < 500) throw new LlmError('provider_error', { status: response.status });
        throw new LlmError('unavailable', { status: response.status });
      } catch (error) {
        const failure = error instanceof LlmError ? error : new LlmError('provider_error');
        if (failure.retryable && attempt < REVOKE_ATTEMPTS) {
          await new Promise((resolve) => setTimeout(resolve, REVOKE_WAIT_MS * attempt));
          continue;
        }
        this.logger.warn('No se pudo confirmar la baja de la sesión de ChatGPT', {
          result: failure.code,
          providerStatus: failure.provider.status,
        });
        return false;
      }
    }
  }

  private async revocationEndpoint(): Promise<string> {
    const response = await this.send('/.well-known/openid-configuration');
    if (!response.ok) throw new LlmError('unavailable', { status: response.status });
    const { revocation_endpoint: endpoint } = (await readJson(response)) as { revocation_endpoint?: unknown };
    // Ahí va el token de renovación: solo al mismo lugar donde se inició sesión.
    if (typeof endpoint === 'string' && URL.canParse(endpoint) && new URL(endpoint).origin === this.origin) {
      return endpoint;
    }
    throw new LlmError('provider_error');
  }

  private async requestToken(form: Record<string, string>, timeoutMs: number): Promise<TokenResponse> {
    const response = await this.send('/api/accounts/oauth/token', { ...form, resource: RESOURCE }, timeoutMs);
    if (response.ok) return (await readJson(response)) as TokenResponse;
    const code = errorCodeOf(await readJson(response).catch(() => null));
    const detail = providerDetail(response.status, code);
    // Un rechazo sin motivo conocido también se resuelve volviendo a entrar.
    const isRejected = response.status === 400 || response.status === 401 || TERMINAL.includes(code ?? '');
    if (isRejected) throw new LlmError('session_expired', detail);
    throw new LlmError(response.status >= 500 || response.status === 429 ? 'unavailable' : 'provider_error', detail);
  }

  private async send(target: string, form?: Record<string, string>, timeoutMs = TIMEOUT_MS): Promise<Response> {
    try {
      return await fetch(target.startsWith('/') ? this.baseUrl + target : target, {
        redirect: 'error',
        signal: AbortSignal.timeout(timeoutMs),
        ...(form && { method: 'POST', body: new URLSearchParams(form) }),
      });
    } catch {
      throw new LlmError('unreachable');
    }
  }
}

/** El cuerpo también puede cortarse a la mitad. */
async function readJson(response: Response): Promise<unknown> {
  let text: string;
  try {
    text = await response.text();
  } catch {
    throw new LlmError('unreachable');
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new LlmError('provider_error', { status: response.status });
  }
}

/** Es seguro que la sesión terminó. Otro `session_expired` puede ser una falla que no se entendió. */
export const endsSession = ({ code, provider }: LlmError) =>
  code === 'session_expired' && TERMINAL.includes(provider.code ?? '');

/** La documentación da los códigos y no la forma del cuerpo: se busca en todos los lugares donde puede venir. */
function errorCodeOf(body: unknown): string | undefined {
  const { error, detail, code, error_code } = Object(body) as Record<string, unknown>;
  const { code: errorCode, type } = Object(error) as Record<string, unknown>;
  const { code: detailCode } = Object(detail) as Record<string, unknown>;
  const found = [errorCode, error, code, error_code, detailCode, type].filter((each) => typeof each === 'string');
  return found.find((each) => TERMINAL.includes(each)) ?? found[0];
}

/** Si no vienen, son los que se pidieron. La documentación no dice si es un texto o una lista. */
function sharesPlan(scope: unknown): boolean {
  if (scope === undefined || scope === null) return true;
  return (Array.isArray(scope) ? scope : String(scope).split(/\s+/)).includes(PLAN_SCOPE);
}

function toSession(clientId: string, tokens: TokenResponse): ChatGptSession | null {
  const { access_token: accessToken, refresh_token: refreshToken, expires_in: expiresIn } = tokens;
  if (typeof accessToken !== 'string' || typeof refreshToken !== 'string') return null;
  const seconds = Number(expiresIn) > 0 ? Number(expiresIn) : DEFAULT_EXPIRES_IN;
  return { clientId, accessToken, refreshToken, expiresAt: Date.now() + seconds * 1000 };
}
