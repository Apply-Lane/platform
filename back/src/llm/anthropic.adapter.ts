import Anthropic from '@anthropic-ai/sdk';
import { Injectable } from '@nestjs/common';
import { AppConfig } from '../config/index.js';
import type { LlmCredential, LlmModel } from './llm-client.js';
import { LlmError, type LlmErrorCode } from './llm-error.js';
import type { Completion, CompletionRequest, ProviderAdapter } from './provider-adapter.js';

const MAX_MODELS_PER_PAGE = 1000;

@Injectable()
export class AnthropicAdapter implements ProviderAdapter {
  constructor(private readonly config: AppConfig) {}

  async complete(credential: LlmCredential, request: CompletionRequest): Promise<Completion> {
    const { content, stop_reason, usage } = await translated(
      this.client(credential).messages.create(
        {
          model: request.model,
          max_tokens: request.maxOutputTokens,
          system: request.instructions,
          messages: [{ role: 'user', content: request.input }],
          output_config: { effort: request.effort, format: { type: 'json_schema', schema: request.schema } },
        },
        { signal: request.signal, timeout: request.timeoutMs },
      ),
    );
    if (stop_reason === 'refusal') throw new LlmError('refused');
    if (stop_reason === 'max_tokens') throw new LlmError('output_truncated');
    if (stop_reason === 'model_context_window_exceeded') throw new LlmError('context_exceeded');
    return {
      text:
        stop_reason === 'schema_enforcement_failed'
          ? null
          : content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join(''),
      usage: { inputTokens: usage.input_tokens, outputTokens: usage.output_tokens },
    };
  }

  async listModels(credential: LlmCredential, signal: AbortSignal): Promise<LlmModel[]> {
    const page = await translated(
      this.client(credential).models.list({ limit: MAX_MODELS_PER_PAGE }, { signal, maxRetries: 0 }),
    );
    return page.data.filter(isUsable).map(({ id, display_name }) => ({ id, name: display_name }));
  }

  private client({ apiKey }: LlmCredential) {
    return new Anthropic({
      apiKey,
      baseURL: this.config.anthropicUrl,
      // El SDK loguea por su cuenta lo que manda y recibe si se lo piden con ANTHROPIC_LOG.
      logLevel: 'off',
      openTelemetry: false,
      fetchOptions: { redirect: 'error' },
    });
  }
}

/** `complete` siempre manda un esquema y un `effort`: un modelo que no los acepta responde 400. */
function isUsable({ lifecycle, capabilities }: Anthropic.ModelInfo): boolean {
  return (
    lifecycle !== 'retired' &&
    (capabilities === null ||
      (capabilities.structured_outputs.supported &&
        capabilities.effort.low.supported &&
        capabilities.effort.medium.supported))
  );
}

async function translated<T>(call: PromiseLike<T>): Promise<T> {
  try {
    return await call;
  } catch (error) {
    throw toLlmError(error);
  }
}

function toLlmError(error: unknown): LlmError {
  if (error instanceof Anthropic.APIUserAbortError) return new LlmError('cancelled');
  if (error instanceof Anthropic.APIConnectionTimeoutError) return new LlmError('timeout');
  if (error instanceof Anthropic.APIConnectionError) return new LlmError('unreachable');
  if (!(error instanceof Anthropic.APIError)) return new LlmError('provider_error');
  const code = error.errorCode ?? error.type;
  return new LlmError(codeOf(error), {
    status: error.status,
    // Es texto que manda el proveedor: solo se guarda si tiene forma de código.
    ...(code !== null && /^[a-z_]{1,60}$/.test(code) && { code }),
  });
}

const SPEND_LIMIT_CODES = ['enforced_spend_limit_reached', 'contract_spend_limit_reached'];

function codeOf({ status, errorCode, apiMessage }: InstanceType<typeof Anthropic.APIError>): LlmErrorCode {
  switch (status) {
    case 400:
      // Estos tres llegan sin un código que los distinga: solo queda leer el texto.
      if (/credit balance|reached your specified (workspace )?API usage limits/i.test(apiMessage ?? ''))
        return 'quota_exceeded';
      return /prompt is too long/i.test(apiMessage ?? '') ? 'context_exceeded' : 'provider_error';
    case 401:
      return 'invalid_credentials';
    case 402:
      return 'quota_exceeded';
    case 403:
      return 'permission_denied';
    case 404:
      return 'model_not_found';
    case 413:
      return 'context_exceeded';
    case 429:
      return errorCode !== null && SPEND_LIMIT_CODES.includes(errorCode) ? 'quota_exceeded' : 'rate_limited';
    case 504:
      return 'timeout';
    default:
      return status !== undefined && status >= 500 ? 'unavailable' : 'provider_error';
  }
}
