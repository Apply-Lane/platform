import { Injectable, Logger } from '@nestjs/common';
import { requestSignal } from './abort.js';
import { AnthropicAdapter } from './anthropic.adapter.js';
import {
  LlmClient,
  type LlmCheck,
  type LlmConfig,
  type LlmOutput,
  type LlmProvider,
  type LlmRequest,
  type LlmResult,
} from './llm-client.js';
import { LlmError, LlmValidationError } from './llm-error.js';
import { LlmSettingsStore } from './llm-settings.store.js';
import type { ProviderAdapter } from './provider-adapter.js';

const REQUEST_TIMEOUT_MS = 120_000;
const CHECK_TIMEOUT_MS = 10_000;
const MAX_ATTEMPTS = 2;

/** Elige el proveedor en cada llamada: cambiar la configuración no pide reiniciar. */
@Injectable()
export class ProviderLlmClient extends LlmClient {
  private readonly logger = new Logger('LlmClient');
  private readonly adapters: Record<LlmProvider, ProviderAdapter>;

  constructor(
    private readonly store: LlmSettingsStore,
    anthropic: AnthropicAdapter,
  ) {
    super();
    this.adapters = { anthropic };
  }

  async generate<T>(request: LlmRequest<T>): Promise<LlmResult<T>> {
    const settings = await this.store.find(request.accountId);
    if (!settings) throw new LlmError('not_configured');
    const { provider, credential } = settings;
    const model = settings.model.id;
    const usage = { inputTokens: 0, outputTokens: 0 };
    const call = this.startCall({ task: request.task, provider, model });
    const signal = requestSignal(request);
    let input = request.input;
    let attempts = 0;
    try {
      while (attempts < MAX_ATTEMPTS) {
        attempts++;
        const {
          text,
          stopped,
          usage: used,
        } = await this.adapters[provider].complete(credential, {
          model,
          instructions: request.instructions,
          input,
          schema: request.output.schema,
          maxOutputTokens: request.maxOutputTokens,
          effort: request.effort,
          timeoutMs: REQUEST_TIMEOUT_MS,
          signal,
        });
        usage.inputTokens += used.inputTokens;
        usage.outputTokens += used.outputTokens;
        if (stopped) throw new LlmError(stopped);
        const reply = parseReply(text, request.output);
        if (reply.ok) {
          const durationMs = call.succeeded({ attempts, ...usage });
          return { value: reply.value, provider, model, usage, durationMs, attempts };
        }
        input = correctionOf(request.input, text, reply.reason);
      }
      throw new LlmError('invalid_output');
    } catch (error) {
      if (error instanceof LlmError) throw call.failed(error, { attempts, ...usage });
      call.crashed({ attempts, ...usage });
      throw error;
    }
  }

  async check({ provider, credential, model }: LlmConfig): Promise<LlmCheck> {
    const call = this.startCall({ task: 'check', provider, model });
    const abort = new AbortController();
    let timer: NodeJS.Timeout | undefined;
    const expired = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        reject(new LlmError('unreachable'));
        abort.abort();
      }, CHECK_TIMEOUT_MS);
    });
    try {
      const models = await Promise.race([this.adapters[provider].listModels(credential, abort.signal), expired]);
      if (model !== null && !models.some(({ id }) => id === model)) {
        return { models, error: call.failed(new LlmError('model_not_found')) };
      }
      call.succeeded();
      return { models, error: null };
    } catch (error) {
      return { models: [], error: call.failed(error) };
    } finally {
      clearTimeout(timer);
    }
  }

  /** Un registro por llamada, sin el contenido. */
  private startCall(call: { task: string; provider: LlmProvider; model: string | null }) {
    const startedAt = performance.now();
    const elapsed = () => Math.round(performance.now() - startedAt);
    return {
      succeeded: (data: object = {}): number => {
        const durationMs = elapsed();
        this.logger.log('Llamada al LLM', { ...call, result: 'ok', durationMs, ...data });
        return durationMs;
      },
      failed: (error: unknown, data: object = {}): LlmError => {
        const failure = error instanceof LlmError ? error : new LlmError('provider_error');
        this.logger.warn('Llamada al LLM', {
          ...call,
          result: failure.code,
          durationMs: elapsed(),
          ...data,
          providerStatus: failure.provider.status,
          providerCode: failure.provider.code,
        });
        return failure;
      },
      /** El error lo registra quien lo atrape: acá queda lo que costó. */
      crashed: (data: object): void =>
        this.logger.error('Llamada al LLM', { ...call, result: 'internal_error', durationMs: elapsed(), ...data }),
    };
  }
}

type Reply<T> = { ok: true; value: T } | { ok: false; reason: string };

function parseReply<T>(text: string | null, output: LlmOutput<T>): Reply<T> {
  if (text === null) return { ok: false, reason: 'The reply did not match the JSON schema.' };
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'The reply was not valid JSON.' };
  }
  try {
    return { ok: true, value: output.parse(json) };
  } catch (error) {
    if (!(error instanceof LlmValidationError)) throw error;
    return { ok: false, reason: error.message };
  }
}

/** Repetir el mismo pedido da el mismo error (ADR-0008 §1): el segundo dice qué estuvo mal. */
function correctionOf(input: string, reply: string | null, reason: string): string {
  return [
    input,
    ...(reply ? [`<previous_reply>\n${reply}\n</previous_reply>`] : []),
    `<validation_error>\n${reason}\n</validation_error>`,
    'Your previous reply was rejected for the reason above. Reply again, fixing it.',
  ].join('\n\n');
}
