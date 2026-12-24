import { Injectable, Logger } from '@nestjs/common';
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../../prisma/index.js';
import { LlmClient } from '../llm-client.js';
import { LlmError } from '../llm-error.js';
import { LlmSettingsStore } from '../llm-settings.store.js';
import { ChatGptConnectionStore } from './chatgpt-connection.store.js';
import type { ChatGptCallbackDto, ChatGptStatusDto, LoginOutcome, StartChatGptLoginDto } from './chatgpt.dto.js';
import { NEW_CLIENT, OpenAiAuth, type ChatGptSession } from './openai-auth.js';

/** OpenAI la deja fija con el primer registro: solo puede cambiar el puerto. La atiende `front/app/auth/`. */
const CALLBACK_PATH = '/auth/chatgpt/callback';
const LOGIN_TTL_MS = 10 * 60_000;
const CLIENT_ID = /^[\w-]{1,200}$/;

/** Vive solo en memoria: con un reinicio en el medio, se vuelve a empezar. */
interface Attempt {
  id: string;
  state: string;
  nonce: string;
  codeVerifier: string;
  redirectUri: string;
  /** Desde dónde se abrió la app, para volver ahí. */
  origin: string;
  clientId: string | null;
  askConsent: boolean;
  /** Del registro que ya existe. Con otra cuenta no hay con quién comparar. */
  subjectHash: string | null;
  expiresAt: number;
  used: boolean;
}

@Injectable()
export class ChatGptLogin {
  private readonly logger = new Logger('ChatGptLogin');
  /** Uno por cuenta: empezar otro deja sin efecto el anterior. */
  private readonly attempts = new Map<string, Attempt>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly store: ChatGptConnectionStore,
    private readonly settings: LlmSettingsStore,
    private readonly auth: OpenAiAuth,
    private readonly llm: LlmClient,
  ) {}

  async status(accountId: string): Promise<ChatGptStatusDto> {
    const { session, clientId, models, lastModel, problem } = await this.store.read(accountId);
    return {
      connected: session !== null,
      waiting: this.pending(accountId) !== undefined,
      registered: clientId !== null,
      models: session ? models : [],
      lastModel,
      problem: session && problem ? new LlmError(problem).getResponse() : null,
    };
  }

  /** Devuelve la página de OpenAI donde sigue el usuario. */
  async start(accountId: string, { origin, newAccount = false }: StartChatGptLoginDto): Promise<string> {
    const id = randomUUID();
    const { hostId, ...registration } = await this.store.startLogin(accountId, id);
    const { port } = new URL(origin);
    const attempt: Attempt = {
      id,
      state: randomToken(),
      nonce: randomToken(),
      codeVerifier: randomToken(),
      // OpenAI pide `127.0.0.1` y no acepta `localhost`.
      redirectUri: `http://127.0.0.1${port && `:${port}`}${CALLBACK_PATH}`,
      origin,
      ...(newAccount ? { clientId: null, subjectHash: null, askConsent: false } : registration),
      expiresAt: Date.now() + LOGIN_TTL_MS,
      used: false,
    };
    this.attempts.set(accountId, attempt);
    return this.auth.authorizationUrl({ ...attempt, hostId });
  }

  async cancel(accountId: string): Promise<void> {
    this.attempts.delete(accountId);
    await this.store.cancelLogin(accountId);
  }

  /** El inicio de sesión ya se dejó sin efecto en la base. */
  forget(accountId: string): void {
    this.attempts.delete(accountId);
  }

  /** Lo que mandó OpenAI al volver. Con un `state` que no es el que se espera no cambia nada. */
  async finish(
    accountId: string,
    callback: ChatGptCallbackDto,
  ): Promise<{ outcome: LoginOutcome; origin: string | null }> {
    const attempt = this.pending(accountId);
    if (!attempt || attempt.used || !isSame(attempt.state, callback.state)) return { outcome: 'expired', origin: null };
    attempt.used = true;
    let outcome: LoginOutcome;
    try {
      outcome = await this.connect(accountId, attempt, callback);
    } catch (error) {
      if (!(error instanceof LlmError)) throw error;
      outcome = error.retryable ? 'unavailable' : 'failed';
      this.logger.warn('No se pudo entrar con ChatGPT', {
        result: error.code,
        providerStatus: error.provider.status,
        providerCode: error.provider.code,
      });
    } finally {
      if (this.attempts.get(accountId) === attempt) this.attempts.delete(accountId);
      await this.store.cancelLogin(accountId, attempt.id);
    }
    this.logger.log('Inicio de sesión con ChatGPT', { outcome });
    return { outcome, origin: attempt.origin };
  }

  /** Borra los tokens primero, aunque OpenAI no conteste. Devuelve si confirmó la baja. */
  async disconnect(accountId: string): Promise<boolean> {
    this.attempts.delete(accountId);
    const session = await this.prisma.$transaction(async (tx) => {
      await this.settings.deletePlan(tx, accountId);
      return this.store.close(tx, accountId);
    });
    return session ? this.auth.revoke(session) : true;
  }

  private pending(accountId: string): Attempt | undefined {
    const attempt = this.attempts.get(accountId);
    return attempt && attempt.expiresAt > Date.now() ? attempt : undefined;
  }

  private async connect(accountId: string, attempt: Attempt, callback: ChatGptCallbackDto): Promise<LoginOutcome> {
    const { code, error, iss } = callback;
    if (iss !== undefined && !this.auth.isIssuer(iss)) return 'failed';
    if (error !== undefined) return error === 'access_denied' ? 'cancelled' : 'failed';
    const clientId = callback.clientId ?? attempt.clientId;
    const isKnown = attempt.clientId === null || attempt.clientId === clientId;
    if (!code || !clientId || !isKnown || clientId === NEW_CLIENT || !CLIENT_ID.test(clientId)) return 'failed';
    await this.store.keepRegistration(accountId, attempt.id, clientId);

    const { session, idToken, sharesPlan } = await this.exchange(accountId, attempt, clientId, code);
    const outcome = await this.accept(accountId, attempt, session, idToken, sharesPlan).catch(async (failure) => {
      await this.auth.revoke(session);
      throw failure;
    });
    if (outcome === 'connected') await this.loadModels(accountId);
    else await this.auth.revoke(session);
    return outcome;
  }

  private async exchange(accountId: string, attempt: Attempt, clientId: string, code: string) {
    try {
      return await this.auth.exchange(code, { ...attempt, clientId });
    } catch (error) {
      if (error instanceof LlmError && error.provider.code === 'invalid_client') {
        await this.store.forgetRegistration(accountId, clientId);
      }
      // Un código rechazado no es una sesión vencida: hay que empezar de nuevo.
      if (error instanceof LlmError && error.code === 'session_expired') {
        throw new LlmError('provider_error', error.provider);
      }
      throw error;
    }
  }

  private async accept(
    accountId: string,
    attempt: Attempt,
    session: ChatGptSession,
    idToken: string,
    sharesPlan: boolean,
  ): Promise<LoginOutcome> {
    const subject = await this.auth.verifyIdToken(idToken, { clientId: session.clientId, nonce: attempt.nonce });
    if (!sharesPlan) {
      await this.store.askConsent(accountId, session.clientId);
      return 'plan_not_shared';
    }
    const subjectHash = createHash('sha256').update(subject).digest('hex');
    if (attempt.subjectHash !== null && attempt.subjectHash !== subjectHash) return 'other_account';
    const { opened, replaced } = await this.store.openSession(accountId, attempt.id, session, subjectHash);
    if (!opened) return 'expired';
    // Con el mismo cliente, la baja de la sesión anterior podría alcanzar a la nueva.
    if (replaced && replaced.clientId !== session.clientId) void this.auth.revoke(replaced);
    return 'connected';
  }

  /** Para elegir uno. Si ya había uno elegido, además es la primera prueba con la sesión nueva. */
  private async loadModels(accountId: string): Promise<void> {
    const { revision, settings } = await this.settings.read(accountId);
    const active = settings?.credential.type === 'chatgpt_plan' ? settings : null;
    const connection = await this.store.read(accountId);
    const { models, error } = await this.llm.check({
      provider: 'openai',
      credential: { type: 'chatgpt_plan', accountId },
      model: active?.model.id ?? null,
    });
    const problem = error?.code ?? null;
    await this.store.recordModels(accountId, connection.revision, { models, problem });
    if (active) await this.settings.recordCheck(accountId, revision, { checkedAt: new Date(), problem });
  }
}

/** 256 bits, con los caracteres que acepta PKCE. */
const randomToken = () => randomBytes(32).toString('base64url');

function isSame(expected: string, received: string | undefined): boolean {
  const [a, b] = [expected, received ?? ''].map((value) => createHash('sha256').update(value).digest());
  return timingSafeEqual(a, b);
}
