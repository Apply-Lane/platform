// PROTOTYPE (spike S5, #11): throwaway, not product code.
import { Agent, fetch } from 'undici';
import { LlmError, type LlmSettings } from './llm-client.js';
import type { Completion, CompletionRequest, LlmAdapter } from './adapter.js';

export const OLLAMA_NUM_CTX = Number(process.env.OLLAMA_NUM_CTX ?? 16384);
const STREAM = process.env.OLLAMA_STREAM !== 'false';
const NO_UNDICI_LIMITS = new Agent({ headersTimeout: 0, bodyTimeout: 0 });

// Translates fetch failures and Ollama's {"error": "..."} responses into the single LlmError.
export function ollamaError(error: unknown, timedOut: () => boolean): LlmError {
  if (error instanceof LlmError) return error;
  if (error instanceof Error && (error.name === 'AbortError' || error.name === 'TimeoutError')) {
    return new LlmError(timedOut() ? 'timeout' : 'cancelled', { cause: error });
  }
  if (error instanceof TypeError) {
    const code = (error.cause as { code?: string })?.code;
    if (code === 'UND_ERR_HEADERS_TIMEOUT' || code === 'UND_ERR_BODY_TIMEOUT') return new LlmError('timeout', { providerType: code, cause: error });
    return new LlmError('unreachable', { providerType: code, cause: error });
  }
  return new LlmError('provider_error', { cause: error });
}

function fromMessage(status: number, message: string): LlmError {
  const detail = { providerStatus: status, providerType: message.slice(0, 120) };
  if (status === 404 || /not found/i.test(message)) return new LlmError('model_not_found', detail);
  if (/context|too long|exceeds/i.test(message)) return new LlmError('context_exceeded', detail);
  if (status === 429) return new LlmError('rate_limited', detail);
  if (status >= 500) return new LlmError('unavailable', detail);
  return new LlmError('provider_error', detail);
}

async function call(settings: LlmSettings, path: string, init: { method: string; headers?: Record<string, string>; body?: string }, signal: AbortSignal | undefined, timeoutMs: number) {
  const timeout = AbortSignal.timeout(timeoutMs);
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
  try {
    const response = await fetch(new URL(path, settings.baseUrl ?? 'http://host.docker.internal:11434'), { ...init, signal: combined, dispatcher: NO_UNDICI_LIMITS });
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      throw fromMessage(response.status, String(body.error ?? ''));
    }
    const type = response.headers.get('content-type') ?? '';
    if (!type.includes('ndjson')) return (await response.json()) as Record<string, unknown>;
    let buffer = '';
    let content = '';
    let last: Record<string, unknown> = {};
    const decoder = new TextDecoder();
    for await (const bytes of response.body!) {
      buffer += decoder.decode(bytes, { stream: true });
      let newline: number;
      while ((newline = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, newline).trim();
        buffer = buffer.slice(newline + 1);
        if (!line) continue;
        const chunk = JSON.parse(line) as Record<string, unknown>;
        if (typeof chunk.error === 'string') throw fromMessage(200, chunk.error);
        content += (chunk.message as { content?: string } | undefined)?.content ?? '';
        if (chunk.done) last = chunk;
      }
    }
    return { ...last, message: { content } };
  } catch (error) {
    throw ollamaError(error, () => timeout.aborted);
  }
}

export class OllamaAdapter implements LlmAdapter {
  async complete(settings: LlmSettings, request: CompletionRequest): Promise<Completion> {
    const body = await call(
      settings,
      '/api/chat',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          model: settings.model,
          stream: STREAM,
          think: false,
          truncate: false,
          format: request.schema,
          keep_alive: '10m',
          options: { num_ctx: OLLAMA_NUM_CTX, num_predict: request.maxOutputTokens, temperature: 0 },
          messages: [
            { role: 'system', content: request.instructions },
            { role: 'user', content: request.input },
          ],
        }),
      },
      request.signal,
      request.timeoutMs,
    );
    const message = body.message as { content?: string } | undefined;
    return {
      text: message?.content ?? '',
      stop: body.done_reason === 'length' ? 'length' : 'end',
      usage: { inputTokens: Number(body.prompt_eval_count ?? 0), outputTokens: Number(body.eval_count ?? 0) },
      loadMs: Math.round(Number(body.load_duration ?? 0) / 1e6),
    };
  }

  async listModels(settings: LlmSettings, signal: AbortSignal): Promise<string[]> {
    const body = await call(settings, '/api/tags', { method: 'GET' }, signal, 10_000);
    return ((body.models as { name: string }[]) ?? []).map((model) => model.name);
  }
}
