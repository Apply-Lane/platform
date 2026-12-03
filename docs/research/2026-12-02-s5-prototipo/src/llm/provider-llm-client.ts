// PROTOTYPE (spike S5, #11): throwaway, not product code.
import { Injectable, Logger } from '@nestjs/common';
import { AnthropicAdapter } from './anthropic.adapter.js';
import { OllamaAdapter } from './ollama.adapter.js';
import { OpenAiAdapter } from './openai.adapter.js';
import { TIMEOUTS, type LlmAdapter } from './adapter.js';
import { LlmClient, LlmError, type LlmCheck, type LlmProviderName, type LlmRequest, type LlmResult, type LlmSettings } from './llm-client.js';

@Injectable()
export class LlmSettingsStore {
  private settings: LlmSettings | null = null;

  current(): LlmSettings | null {
    return this.settings;
  }

  set(settings: LlmSettings | null) {
    this.settings = settings;
  }

  masked() {
    if (!this.settings) return null;
    const { apiKey, ...rest } = this.settings;
    return { ...rest, apiKey: apiKey ? `…${apiKey.slice(-4)}` : undefined };
  }
}

const ADAPTERS: Record<LlmProviderName, LlmAdapter> = {
  anthropic: new AnthropicAdapter(),
  openai: new OpenAiAdapter(),
  ollama: new OllamaAdapter(),
};

@Injectable()
export class ProviderLlmClient extends LlmClient {
  private readonly logger = new Logger('LlmClient');

  constructor(private readonly store: LlmSettingsStore) {
    super();
  }

  // Calls the configured provider, validates the JSON against the request's output and retries once if it does not validate.
  async generate<T>(request: LlmRequest<T>): Promise<LlmResult<T>> {
    const settings = this.store.current();
    if (!settings) throw new LlmError('not_configured');
    const adapter = ADAPTERS[settings.provider];
    const started = performance.now();
    const invalidAttempts: string[] = [];
    const usage = { inputTokens: 0, outputTokens: 0 };
    let loadMs: number | undefined;
    try {
      for (let attempt = 1; attempt <= 2; attempt++) {
        const completion = await adapter.complete(settings, {
          name: request.output.name,
          schema: request.output.schema,
          instructions: request.instructions,
          input: request.input,
          maxOutputTokens: request.maxOutputTokens,
          effort: request.effort,
          signal: request.signal,
          timeoutMs: settings.provider === 'ollama' ? TIMEOUTS.localRequestMs : TIMEOUTS.cloudRequestMs,
        });
        usage.inputTokens += completion.usage.inputTokens;
        usage.outputTokens += completion.usage.outputTokens;
        loadMs ??= completion.loadMs;
        if (completion.stop === 'refusal') throw new LlmError('refused');
        if (completion.stop === 'context') throw new LlmError('context_exceeded');
        if (completion.stop === 'length') throw new LlmError('output_truncated');
        const problem = parseProblem(completion.text, request.output.parse);
        if (problem.ok) {
          const durationMs = Math.round(performance.now() - started);
          this.logger.log('LLM ok', { task: request.task, provider: settings.provider, model: settings.model, durationMs, attempt, ...usage });
          return { value: problem.value, provider: settings.provider, model: settings.model, usage, durationMs, attempts: attempt, invalidAttempts, loadMs };
        }
        invalidAttempts.push(problem.reason);
      }
      throw new LlmError('invalid_output', { providerType: invalidAttempts.join(' | ').slice(0, 300) });
    } catch (error) {
      const llmError = error instanceof LlmError ? error : new LlmError('provider_error', { cause: error });
      const durationMs = Math.round(performance.now() - started);
      this.logger.warn('LLM failed', { task: request.task, provider: settings.provider, model: settings.model, durationMs, code: llmError.code, providerStatus: llmError.detail.providerStatus });
      Object.assign(llmError, { usage, durationMs });
      throw llmError;
    }
  }

  async check(settings: LlmSettings, signal?: AbortSignal): Promise<LlmCheck> {
    const started = performance.now();
    const timeout = AbortSignal.timeout(TIMEOUTS.checkMs);
    try {
      const models = await ADAPTERS[settings.provider].listModels(settings, signal ? AbortSignal.any([signal, timeout]) : timeout);
      if (!models.some((model) => model === settings.model || model === `${settings.model}:latest`)) throw new LlmError('model_not_found');
      return { ok: true, provider: settings.provider, model: settings.model, durationMs: Math.round(performance.now() - started) };
    } catch (error) {
      const llmError = error instanceof LlmError ? error : new LlmError('provider_error', { cause: error });
      const code = llmError.code === 'cancelled' && timeout.aborted ? new LlmError('unreachable') : llmError;
      return { ok: false, provider: settings.provider, model: settings.model, durationMs: Math.round(performance.now() - started), error: code.view() };
    }
  }
}

function parseProblem<T>(text: string, parse: (value: unknown) => T): { ok: true; value: T } | { ok: false; reason: string } {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, reason: `json: ${text.slice(0, 60)}` };
  }
  try {
    return { ok: true, value: parse(json) };
  } catch (error) {
    return { ok: false, reason: `schema: ${(error as Error).message.slice(0, 200)}` };
  }
}
