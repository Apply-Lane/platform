import { Injectable, Logger } from '@nestjs/common';
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../../prisma/index.js';
import { LlmClient } from '../llm-client.js';
import { LlmError, problemAfterCheck, providerDetail, type ProviderDetail } from '../llm-error.js';
import { LlmSettingsStore } from '../llm-settings.store.js';
import { ChatGptConnectionStore } from './chatgpt-connection.store.js';
import { ChatGptSessions } from './chatgpt-sessions.js';
import type { ChatGptCallbackDto, ChatGptStatusDto, LoginOutcome, StartChatGptLoginDto } from './chatgpt.dto.js';
import { NEW_CLIENT, OpenAiAuth, UNKNOWN_CLIENT, type NewSession } from './openai-auth.js';

/** OpenAI la deja fija con el primer registro: solo puede cambiar el puerto. La atiende `front/app/auth/`. */
const CALLBACK_PATH = '/auth/chatgpt/callback';
const LOGIN_TTL_MS = 10 * 60_000;
/** OpenAI no dice qué forma tiene. */
const CLIENT_ID = /^[\x21-\x7e]{1,500}$/;

/** Vive solo en memoria: con un reinicio en el medio, se vuelve a empezar. */
interface Attempt {
  id: string;
  state: string;
  nonce: string;
  codeVerifier: string;
  redirectUri: string;
  newAccount: boolean;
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
  /** Empezar y cancelar, de a uno por cuenta: la memoria y la base quedan con el mismo intento. */
  private readonly turns = new Map<string, Promise<unknown>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly store: ChatGptConnectionStore,
    private readonly settings: LlmSettingsStore,
    private readonly sessions: ChatGptSessions,
    private readonly auth: OpenAiAuth,
    private readonly llm: LlmClient,
  ) {}

  async status(accountId: string): Promise<ChatGptStatusDto> {
    const { session, clientId, models, lastModel, problem } = await this.store.read(accountId);
    const attempt = this.pending(accountId);
    return {
      connected: session !== null,
      waiting: attempt !== undefined,
      newAccount: attempt?.newAccount ?? false,
      registered: clientId !== null,
      models: session ? models : [],
      lastModel,
      problem: session && problem ? new LlmError(problem).getResponse() : null,
    };
  }

  /** Devuelve la página de OpenAI donde sigue el usuario. */
  start(accountId: string, request: StartChatGptLoginDto): Promise<string> {
    return this.inTurn(accountId, () => this.startNow(accountId, request));
  }

  private async startNow(accountId: string, { origin, newAccount = false }: StartChatGptLoginDto): Promise<string> {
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
      newAccount,
      ...(newAccount ? { clientId: null, subjectHash: null, askConsent: false } : registration),
      expiresAt: Date.now() + LOGIN_TTL_MS,
      used: false,
    };
    this.attempts.set(accountId, attempt);
    return this.auth.authorizationUrl({ ...attempt, hostId });
  }

  cancel(accountId: string): Promise<void> {
    return this.inTurn(accountId, async () => {
      this.attempts.delete(accountId);
      await this.store.cancelLogin(accountId);
    });
  }

  /** El inicio de sesión ya se dejó sin efecto en la base. */
  forget(accountId: string): void {
    this.attempts.delete(accountId);
  }

  /** Lo que mandó OpenAI al volver. Con un `state` que no es el que se espera no cambia nada. */
  async finish(accountId: string, callback: ChatGptCallbackDto): Promise<LoginOutcome> {
    const attempt = this.pending(accountId);
    if (!attempt || attempt.used || !isSame(attempt.state, callback.state)) return 'expired';
    attempt.used = true;
    let outcome: LoginOutcome;
    try {
      outcome = await this.connect(accountId, attempt, callback);
    } catch (error) {
      if (!(error instanceof LlmError)) throw error;
      outcome = error.retryable ? 'unavailable' : 'failed';
      this.logFailure(error.code, error.provider);
    } finally {
      if (this.attempts.get(accountId) === attempt) this.attempts.delete(accountId);
      await this.store.cancelLogin(accountId, attempt.id);
    }
    this.logger.log('Inicio de sesión con ChatGPT', { outcome });
    return outcome;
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

  private async inTurn<T>(accountId: string, work: () => Promise<T>): Promise<T> {
    const turn = (this.turns.get(accountId) ?? Promise.resolve()).then(work);
    const settled = turn.catch(() => {});
    this.turns.set(accountId, settled);
    try {
      return await turn;
    } finally {
      if (this.turns.get(accountId) === settled) this.turns.delete(accountId);
    }
  }

  /** Nada de lo que mandó OpenAI, salvo un código corto. */
  private logFailure(reason: string, { status, code }: ProviderDetail): void {
    this.logger.warn('No se pudo entrar con ChatGPT', { reason, providerStatus: status, providerCode: code });
  }

  private pending(accountId: string): Attempt | undefined {
    const attempt = this.attempts.get(accountId);
    return attempt && attempt.expiresAt > Date.now() ? attempt : undefined;
  }

  private async connect(accountId: string, attempt: Attempt, callback: ChatGptCallbackDto): Promise<LoginOutcome> {
    const { code, clientId = attempt.clientId, error, iss } = callback;
    const refuse = (reason: string) => {
      this.logFailure(reason, providerDetail(undefined, error));
      return 'failed' as const;
    };
    if (iss !== undefined && !this.auth.isIssuer(iss)) return refuse('issuer_mismatch');
    if (error === 'access_denied') return 'cancelled';
    if (error !== undefined) return refuse('callback_error');
    if (!code) return refuse('code_missing');
    if (!clientId || clientId === NEW_CLIENT) return refuse('client_missing');
    if (attempt.clientId !== null && attempt.clientId !== clientId) return refuse('client_mismatch');
    if (!CLIENT_ID.test(clientId)) return refuse('client_format');
    await this.store.keepRegistration(accountId, attempt.id, clientId);

    const answer = await this.exchange(accountId, attempt, clientId, code);
    let outcome: LoginOutcome = 'failed';
    try {
      outcome = await this.accept(accountId, attempt, answer);
    } finally {
      if (outcome !== 'connected' && answer.issued) await this.sessions.drop(accountId, answer.issued);
    }
    if (outcome !== 'connected') return outcome;
    await this.loadModels(accountId, attempt.subjectHash !== null);
    // Mientras se traían los modelos se pudo desconectar.
    return (await this.store.read(accountId)).session ? 'connected' : 'expired';
  }

  private async exchange(accountId: string, attempt: Attempt, clientId: string, code: string) {
    try {
      return await this.auth.exchange(code, { ...attempt, clientId });
    } catch (error) {
      if (error instanceof LlmError && error.provider.code === UNKNOWN_CLIENT) {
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
    { session, idToken, sharesPlan }: NewSession,
  ): Promise<LoginOutcome> {
    if (!session || !idToken) throw new LlmError('provider_error', { code: 'incomplete_session' });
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
  private async loadModels(accountId: string, isSameAccount: boolean): Promise<void> {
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
    if (!active) return;
    const known = active.lastCheck.problem;
    // El permiso se acaba de dar; con la misma cuenta, lo demás sigue igual.
    const isKept = isSameAccount && known !== 'plan_permission_denied';
    const left = isKept ? problemAfterCheck(known, problem) : problem;
    await this.settings.recordCheck(accountId, revision, { checkedAt: new Date(), problem: left }, known);
  }
}

/** 256 bits, con los caracteres que acepta PKCE. */
const randomToken = () => randomBytes(32).toString('base64url');

function isSame(expected: string, received: string | undefined): boolean {
  const [a, b] = [expected, received ?? ''].map((value) => createHash('sha256').update(value).digest());
  return timingSafeEqual(a, b);
}
