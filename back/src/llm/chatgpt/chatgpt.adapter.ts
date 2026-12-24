import { Injectable } from '@nestjs/common';
import OpenAI from 'openai';
import { AppConfig } from '../../config/index.js';
import { abortCode } from '../abort.js';
import type { LlmCredential, LlmModel, LlmUsage } from '../llm-client.js';
import { LlmError, providerDetail, type LlmErrorCode } from '../llm-error.js';
import type { Completion, CompletionRequest, ProviderAdapter } from '../provider-adapter.js';
import { ChatGptSessions } from './chatgpt-sessions.js';

/**
 * El uso del plan no acepta `max_output_tokens`: este tope corta una respuesta que no termina. Un token rara vez pasa
 * de 8 caracteres.
 */
const MAX_CHARS_PER_TOKEN = 8;
/** Lo que se recibe en total, también lo que no es texto. Cada pedazo de respuesta viene en un evento de unos 200 bytes. */
const MAX_RECEIVED_BYTES = 8 * 2 ** 20;

/** El modelo de `GET /v1/models` con el uso del plan: no es el de la API con una key. */
interface PlanModel {
  slug: string;
  display_name: string;
  visibility: string;
}

/** ChatGPT con el plan del usuario (ADR-0008, actualización del 2026-12-24). */
@Injectable()
export class ChatGptAdapter implements ProviderAdapter {
  constructor(
    private readonly config: AppConfig,
    private readonly sessions: ChatGptSessions,
  ) {}

  complete(credential: LlmCredential, request: CompletionRequest): Promise<Completion> {
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(request.timeoutMs)]);
    return this.withSession(credential, signal, (client) => streamed(client, request, signal));
  }

  listModels(credential: LlmCredential, signal: AbortSignal): Promise<LlmModel[]> {
    return this.withSession(credential, signal, async (client) => {
      const { models } = await client.get<{ models?: PlanModel[] }>('/models', { signal });
      if (!Array.isArray(models)) throw new LlmError('provider_error');
      return models
        .filter(({ visibility }) => visibility === 'list')
        .map(({ slug, display_name }) => ({ id: slug, name: display_name || slug }));
    });
  }

  /** Si OpenAI rechaza el token, lo renueva y prueba una vez más. */
  private async withSession<T>(
    credential: LlmCredential,
    signal: AbortSignal,
    call: (client: OpenAI) => Promise<T>,
  ): Promise<T> {
    if (credential.type !== 'chatgpt_plan') throw new Error('ChatGPT se usa solo con el plan del usuario');
    const attempt = async (accessToken: string) => {
      try {
        return await call(this.client(accessToken));
      } catch (error) {
        const failure = signal.aborted ? new LlmError(abortCode(signal)) : toLlmError(error);
        if (failure.code === 'plan_permission_denied') await this.sessions.askConsent(credential.accountId);
        throw failure;
      }
    };
    const accessToken = await this.sessions.accessToken(credential.accountId, signal);
    try {
      return await attempt(accessToken);
    } catch (error) {
      if (!(error instanceof LlmError) || error.code !== 'session_expired') throw error;
    }
    return attempt(await this.sessions.accessToken(credential.accountId, signal, accessToken));
  }

  private client(accessToken: string) {
    return new OpenAI({
      apiKey: accessToken,
      baseURL: `${this.config.openAiApiUrl.replace(/\/+$/, '')}/v1`,
      // El SDK completa estos con variables de entorno, que son de otra cuenta.
      adminAPIKey: null,
      organization: null,
      project: null,
      defaultHeaders: { authorization: `Bearer ${accessToken}` },
      // El SDK loguea por su cuenta lo que manda y recibe si se lo piden con OPENAI_LOG.
      logLevel: 'off',
      maxRetries: 0,
      fetchOptions: { redirect: 'error' },
      fetch: limitedFetch,
    });
  }
}

async function limitedFetch(...request: Parameters<typeof fetch>): Promise<Response> {
  const response = await fetch(...request);
  if (!response.body) return response;
  let received = 0;
  const limit = new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
    transform(chunk, controller) {
      received += chunk.byteLength;
      if (received > MAX_RECEIVED_BYTES) controller.error(new LlmError('output_truncated'));
      else controller.enqueue(chunk);
    },
  });
  return new Response(response.body.pipeThrough(limit), response);
}

async function streamed(client: OpenAI, request: CompletionRequest, signal: AbortSignal): Promise<Completion> {
  const events = await client.responses.create(
    {
      model: request.model,
      instructions: request.instructions,
      input: [{ role: 'user', content: request.input }],
      reasoning: { effort: request.effort },
      text: { format: { type: 'json_schema', name: 'output', schema: request.schema, strict: true } },
      store: false,
      stream: true,
    },
    { signal, timeout: request.timeoutMs },
  );
  const maxLength = request.maxOutputTokens * MAX_CHARS_PER_TOKEN;
  let text = '';
  let refused = false;
  for await (const event of events) {
    switch (event.type) {
      case 'response.output_text.delta':
        text += event.delta;
        // Salir del bucle corta el pedido.
        if (text.length > maxLength) return { text, stopped: 'output_truncated', usage: usageOf(null) };
        break;
      case 'response.refusal.delta':
      case 'response.refusal.done':
        refused = true;
        break;
      case 'response.completed':
        if ((event.response.status ?? 'completed') !== 'completed') {
          throw new LlmError('provider_error', { code: 'response_not_completed' });
        }
        return { text, stopped: refused ? 'refused' : undefined, usage: usageOf(event.response.usage) };
      case 'response.incomplete': {
        const reason = event.response.incomplete_details?.reason;
        const stopped = reason === 'content_filter' ? 'refused' : 'output_truncated';
        return { text, stopped, usage: usageOf(event.response.usage) };
      }
      case 'response.failed':
        throw failure(undefined, event.response.error?.code);
      case 'error':
        throw failure(undefined, event.code, event.param);
    }
  }
  // Sin `response.completed` no se sabe si la respuesta está entera.
  throw new LlmError('unavailable', { code: 'stream_ended' });
}

function usageOf(usage: { input_tokens: number; output_tokens: number } | null | undefined): LlmUsage {
  return { inputTokens: usage?.input_tokens ?? 0, outputTokens: usage?.output_tokens ?? 0 };
}

function toLlmError(error: unknown): LlmError {
  if (error instanceof LlmError) return error;
  if (error instanceof OpenAI.APIConnectionTimeoutError) return new LlmError('timeout');
  if (error instanceof OpenAI.APIConnectionError) return new LlmError('unreachable');
  if (error instanceof OpenAI.APIError) return failure(error.status, error.code, error.param);
  // Una conexión que se corta con la respuesta a medio llegar.
  return new LlmError(error instanceof TypeError ? 'unreachable' : 'provider_error');
}

const failure = (status?: number, code?: unknown, param?: unknown) =>
  new LlmError(codeOf(status, code, param), providerDetail(status, code, param));

const CODES: Record<string, LlmErrorCode> = {
  subscription_sharing_usage_limit_exceeded: 'plan_quota_exceeded',
  subscription_sharing_user_not_eligible: 'plan_not_eligible',
  subscription_sharing_invalid_user: 'session_expired',
  subscription_sharing_usage_unavailable: 'unavailable',
  subscription_sharing_user_unavailable: 'unavailable',
  subscription_sharing_route_not_supported: 'provider_error',
  chatpass_v2_scope_not_authorized: 'plan_permission_denied',
  chatpass_v2_invalid_authorization_context: 'plan_permission_denied',
  model_not_found: 'model_not_found',
  context_length_exceeded: 'context_exceeded',
  rate_limit_exceeded: 'rate_limited',
  server_error: 'unavailable',
};

/** Antes del stream el cuerpo puede venir sin código: queda el status. */
function codeOf(status: number | undefined, code: unknown, param: unknown): LlmErrorCode {
  if (code === 'subscription_sharing_unsupported_capability') {
    return param === 'model' ? 'model_not_found' : 'provider_error';
  }
  if (typeof code === 'string' && Object.hasOwn(CODES, code)) return CODES[code];
  switch (status) {
    case 401:
      return 'session_expired';
    case 403:
      return 'plan_permission_denied';
    case 404:
      return 'model_not_found';
    case 413:
      return 'context_exceeded';
    case 429:
      return 'rate_limited';
    case 504:
      return 'timeout';
    default:
      return status !== undefined && status >= 500 ? 'unavailable' : 'provider_error';
  }
}
