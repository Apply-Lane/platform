// PROTOTYPE (spike S5, #11): throwaway, not product code.
import Anthropic from '@anthropic-ai/sdk';
import { LlmError, type LlmSettings } from './llm-client.js';
import type { Completion, CompletionRequest, LlmAdapter } from './adapter.js';

// Translates every failure of the Anthropic SDK into the single LlmError.
export function anthropicError(error: unknown): LlmError {
  if (error instanceof LlmError) return error;
  if (error instanceof Anthropic.APIUserAbortError) return new LlmError('cancelled', { cause: error });
  if (error instanceof Anthropic.APIConnectionTimeoutError) return new LlmError('timeout', { cause: error });
  if (error instanceof Anthropic.APIConnectionError) return new LlmError('unreachable', { cause: error });
  if (error instanceof Anthropic.APIError) {
    const status = error.status;
    const type = (error.error as { error?: { type?: string; message?: string } } | undefined)?.error?.type;
    const message = (error.error as { error?: { message?: string } } | undefined)?.error?.message ?? '';
    const retryAfter = Number(error.headers?.get?.('retry-after')) || undefined;
    const detail = { providerStatus: status, providerType: type, retryAfterSeconds: retryAfter, cause: error };
    if (status === 401) return new LlmError('invalid_credentials', detail);
    if (status === 402) return new LlmError('quota_exceeded', detail);
    if (status === 403) return new LlmError('permission_denied', detail);
    if (status === 404) return new LlmError('model_not_found', detail);
    if (status === 429) return new LlmError(/spend|limit.*reached|cap/i.test(message) && !retryAfter ? 'quota_exceeded' : 'rate_limited', detail);
    if (status === 400 && /credit balance/i.test(message)) return new LlmError('quota_exceeded', detail);
    if (status === 400 && /prompt is too long|context window|too many tokens/i.test(message)) return new LlmError('context_exceeded', detail);
    if (status === 413) return new LlmError('context_exceeded', detail);
    if (status !== undefined && status >= 500) return new LlmError('unavailable', detail);
    return new LlmError('provider_error', detail);
  }
  return new LlmError('provider_error', { cause: error });
}

export class AnthropicAdapter implements LlmAdapter {
  private client(settings: LlmSettings, timeout: number) {
    return new Anthropic({ apiKey: settings.apiKey ?? '', baseURL: settings.baseUrl, timeout, maxRetries: 2 });
  }

  async complete(settings: LlmSettings, request: CompletionRequest): Promise<Completion> {
    try {
      const message = await this.client(settings, request.timeoutMs).messages.create(
        {
          model: settings.model,
          max_tokens: request.maxOutputTokens,
          system: request.instructions,
          messages: [{ role: 'user', content: request.input }],
          output_config: { format: { type: 'json_schema', schema: request.schema }, effort: request.effort },
        },
        { signal: request.signal },
      );
      const text = message.content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join('');
      const stopReason: string | null = message.stop_reason;
      const stop =
        stopReason === 'refusal' ? 'refusal' : stopReason === 'max_tokens' ? 'length' : stopReason === 'model_context_window_exceeded' ? 'context' : 'end';
      return { text, stop, usage: { inputTokens: message.usage.input_tokens, outputTokens: message.usage.output_tokens } };
    } catch (error) {
      throw anthropicError(error);
    }
  }

  async listModels(settings: LlmSettings, signal: AbortSignal): Promise<string[]> {
    try {
      const page = await this.client(settings, 10_000).models.list({ limit: 100 }, { signal });
      return page.data.map((model) => model.id);
    } catch (error) {
      throw anthropicError(error);
    }
  }
}
