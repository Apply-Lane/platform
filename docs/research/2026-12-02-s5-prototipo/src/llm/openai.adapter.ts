// PROTOTYPE (spike S5, #11): throwaway, not product code.
import OpenAI from 'openai';
import { LlmError, type LlmSettings } from './llm-client.js';
import type { Completion, CompletionRequest, LlmAdapter } from './adapter.js';

// Translates every failure of the OpenAI SDK into the single LlmError.
export function openaiError(error: unknown): LlmError {
  if (error instanceof LlmError) return error;
  if (error instanceof OpenAI.APIUserAbortError) return new LlmError('cancelled', { cause: error });
  if (error instanceof OpenAI.APIConnectionTimeoutError) return new LlmError('timeout', { cause: error });
  if (error instanceof OpenAI.APIConnectionError) return new LlmError('unreachable', { cause: error });
  if (error instanceof OpenAI.APIError) {
    const status = error.status;
    const code = typeof error.code === 'string' ? error.code : undefined;
    const retryAfter = Number(error.headers?.get?.('retry-after')) || undefined;
    const detail = { providerStatus: status, providerType: code ?? error.type ?? undefined, retryAfterSeconds: retryAfter, cause: error };
    if (status === 401) return new LlmError('invalid_credentials', detail);
    if (status === 403) return new LlmError('permission_denied', detail);
    if (status === 404) return new LlmError('model_not_found', detail);
    if (status === 429) return new LlmError(code === 'insufficient_quota' || /spend_limit|credit_balance/.test(code ?? '') ? 'quota_exceeded' : 'rate_limited', detail);
    if (status === 400 && (code === 'context_length_exceeded' || /context length|context window/i.test(error.message))) return new LlmError('context_exceeded', detail);
    if (status !== undefined && status >= 500) return new LlmError('unavailable', detail);
    return new LlmError('provider_error', detail);
  }
  return new LlmError('provider_error', { cause: error });
}

export class OpenAiAdapter implements LlmAdapter {
  private client(settings: LlmSettings, timeout: number) {
    return new OpenAI({ apiKey: settings.apiKey ?? '', baseURL: settings.baseUrl, timeout, maxRetries: 2 });
  }

  async complete(settings: LlmSettings, request: CompletionRequest): Promise<Completion> {
    try {
      const response = await this.client(settings, request.timeoutMs).responses.create(
        {
          model: settings.model,
          instructions: request.instructions,
          input: request.input,
          max_output_tokens: request.maxOutputTokens,
          reasoning: { effort: request.effort },
          store: false,
          text: { format: { type: 'json_schema', name: request.name, schema: request.schema, strict: true } },
        },
        { signal: request.signal },
      );
      const refused = response.output.some(
        (item) => item.type === 'message' && item.content.some((part) => part.type === 'refusal'),
      );
      const truncated = response.status === 'incomplete' && response.incomplete_details?.reason === 'max_output_tokens';
      return {
        text: response.output_text,
        stop: refused ? 'refusal' : truncated ? 'length' : 'end',
        usage: { inputTokens: response.usage?.input_tokens ?? 0, outputTokens: response.usage?.output_tokens ?? 0 },
      };
    } catch (error) {
      throw openaiError(error);
    }
  }

  async listModels(settings: LlmSettings, signal: AbortSignal): Promise<string[]> {
    try {
      const page = await this.client(settings, 10_000).models.list({ signal });
      return page.data.map((model) => model.id);
    } catch (error) {
      throw openaiError(error);
    }
  }
}
