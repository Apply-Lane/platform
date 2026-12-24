import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { abortCode } from '../abort.js';
import { LlmError } from '../llm-error.js';
import { ChatGptConnectionStore } from './chatgpt-connection.store.js';
import { OpenAiAuth, PLAN_SCOPE_MISSING, type ChatGptSession } from './openai-auth.js';

/** El token de acceso dura una hora: se renueva un rato antes, así una falla pasajera no corta nada. */
const REFRESH_BEFORE_MS = 5 * 60_000;
const SAVE_ATTEMPTS = 4;
const SAVE_WAIT_MS = 250;

/** Da un token de acceso que sirve, renovándolo si hace falta. */
@Injectable()
export class ChatGptSessions implements OnModuleDestroy {
  private readonly logger = new Logger('ChatGptSessions');
  /** Una renovación a la vez por cuenta: usar dos veces el mismo token de renovación cierra la sesión. */
  private readonly renewing = new Map<string, Promise<ChatGptSession>>();

  constructor(
    private readonly store: ChatGptConnectionStore,
    private readonly auth: OpenAiAuth,
  ) {}

  /** Al apagar, una renovación en curso termina y se guarda: el token anterior ya no sirve. */
  async onModuleDestroy() {
    await Promise.allSettled(this.renewing.values());
  }

  /** `rejected` es un token que OpenAI no aceptó aunque no haya vencido. */
  async accessToken(accountId: string, signal: AbortSignal, rejected?: string): Promise<string> {
    const { session } = await this.store.read(accountId);
    if (!session) throw new LlmError('session_expired');
    const { accessToken, expiresAt } = session;
    const remaining = expiresAt - Date.now();
    if (accessToken !== rejected && remaining > REFRESH_BEFORE_MS) return accessToken;
    try {
      return (await unlessAborted(this.renew(accountId, accessToken), signal)).accessToken;
    } catch (error) {
      const isPassing = error instanceof LlmError && error.code !== 'session_expired' && !signal.aborted;
      if (isPassing && accessToken !== rejected && remaining > 0) return accessToken;
      throw error;
    }
  }

  /** OpenAI contestó que falta el permiso para usar el plan. */
  async askConsent(accountId: string): Promise<void> {
    await this.store.askConsent(accountId);
  }

  /** Sigue aunque quien la pidió se vaya: cortarla puede perder el token nuevo. */
  private renew(accountId: string, stale: string): Promise<ChatGptSession> {
    let renewal = this.renewing.get(accountId);
    if (!renewal) {
      renewal = this.renewOnce(accountId, stale).finally(() => this.renewing.delete(accountId));
      this.renewing.set(accountId, renewal);
    }
    return renewal;
  }

  private async renewOnce(accountId: string, stale: string): Promise<ChatGptSession> {
    // Se vuelve a leer: otra renovación pudo terminar entre la lectura de quien llama y esta.
    const { revision, session } = await this.store.read(accountId);
    if (!session || revision === null) throw new LlmError('session_expired');
    if (session.accessToken !== stale) return session;
    let renewed: ChatGptSession;
    try {
      renewed = await this.auth.refresh(session);
    } catch (error) {
      const failure = error instanceof LlmError ? error : new LlmError('provider_error');
      this.logger.warn('No se pudo renovar la sesión de ChatGPT', {
        result: failure.code,
        providerStatus: failure.provider.status,
        providerCode: failure.provider.code,
      });
      if (failure.provider.code === PLAN_SCOPE_MISSING) await this.store.askConsent(accountId, session.clientId);
      if (failure.code === 'session_expired') await this.store.renewSession(accountId, revision, null);
      throw failure;
    }
    if (await this.save(accountId, revision, renewed)) return renewed;
    return this.discard(accountId, renewed);
  }

  /** El token anterior ya no sirve: si la base falla un momento, se insiste antes de perder la sesión. */
  private async save(accountId: string, revision: string, session: ChatGptSession): Promise<boolean> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.store.renewSession(accountId, revision, session);
      } catch (error) {
        if (attempt === SAVE_ATTEMPTS) throw error;
        await new Promise((resolve) => setTimeout(resolve, SAVE_WAIT_MS * attempt));
      }
    }
  }

  /** La sesión se cerró mientras se renovaba: el token nuevo no se guarda, y se da de baja. */
  private async discard(accountId: string, renewed: ChatGptSession): Promise<ChatGptSession> {
    const { session: current } = await this.store.read(accountId);
    // Con el mismo cliente, la baja podría alcanzar a la sesión nueva.
    if (current?.clientId !== renewed.clientId) void this.auth.revoke(renewed);
    if (current) return current;
    throw new LlmError('session_expired');
  }
}

function unlessAborted<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const abort = () => reject(new LlmError(abortCode(signal)));
    if (signal.aborted) abort();
    signal.addEventListener('abort', abort, { once: true });
    work.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort));
  });
}
