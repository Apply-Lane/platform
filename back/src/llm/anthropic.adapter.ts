import Anthropic from '@anthropic-ai/sdk';
import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { AppConfig, DEFAULT_ANTHROPIC_URL } from '../config/index.js';
import { abortCode } from './abort.js';
import type { LlmCredential, LlmModel } from './llm-client.js';
import { LlmError, type LlmErrorCode } from './llm-error.js';
import type { Completion, CompletionRequest, ProviderAdapter } from './provider-adapter.js';

const MAX_MODELS_PER_PAGE = 1000;

/** Los demás motivos de corte dejan una respuesta para validar. */
const STOPPED: Partial<Record<Anthropic.StopReason, LlmErrorCode>> = {
  refusal: 'refused',
  max_tokens: 'output_truncated',
  model_context_window_exceeded: 'context_exceeded',
};

@Injectable()
export class AnthropicAdapter implements ProviderAdapter, OnModuleInit {
  private readonly logger = new Logger('AnthropicAdapter');

  constructor(private readonly config: AppConfig) {}

  onModuleInit() {
    const { origin } = new URL(this.config.anthropicUrl);
    if (origin === DEFAULT_ANTHROPIC_URL) return;
    this.logger.warn('ANTHROPIC_API_URL cambia a dónde va la API key: no es la API de Claude', { origin });
  }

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
      request.signal,
    );
    return {
      text:
        stop_reason === 'schema_enforcement_failed'
          ? null
          : content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join(''),
      stopped: stop_reason === null ? undefined : STOPPED[stop_reason],
      usage: { inputTokens: usage.input_tokens, outputTokens: usage.output_tokens },
    };
  }

  async listModels(credential: LlmCredential, signal: AbortSignal): Promise<LlmModel[]> {
    const page = await translated(
      this.client(credential).models.list({ limit: MAX_MODELS_PER_PAGE }, { signal, maxRetries: 0 }),
      signal,
    );
    return page.data.filter(isUsable).map(({ id, display_name }) => ({ id, name: display_name }));
  }

  private client(credential: LlmCredential) {
    if (credential.type !== 'api_key') throw new Error('Claude se usa solo con una API key');
    const { apiKey } = credential;
    return new Anthropic({
      apiKey,
      baseURL: this.config.anthropicUrl,
      // El SDK suma los encabezados de ANTHROPIC_CUSTOM_HEADERS, que pueden traer otra credencial.
      defaultHeaders: { authorization: `Bearer ${apiKey}`, 'x-api-key': null },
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

async function translated<T>(call: PromiseLike<T>, signal: AbortSignal): Promise<T> {
  try {
    return await call;
  } catch (error) {
    // Con el cuerpo a medio llegar, el SDK tira un error que no dice que fue una cancelación.
    throw signal.aborted ? new LlmError(abortCode(signal)) : toLlmError(error);
  }
}

function toLlmError(error: unknown): LlmError {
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
