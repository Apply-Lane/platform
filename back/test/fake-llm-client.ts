import { abortCode, requestSignal } from '../src/llm/abort.js';
import {
  LlmClient,
  LlmError,
  LlmValidationError,
  type LlmCheck,
  type LlmRequest,
  type LlmResult,
} from '../src/llm/index.js';

/** El LLM en memoria: contesta lo que se le cargó para cada tarea, y lo valida con el `parse` del pedido. */
export class FakeLlmClient extends LlmClient {
  readonly requests: LlmRequest<unknown>[] = [];
  private readonly replies = new Map<string, unknown[]>();
  configured = true;

  /**
   * Un valor, un `LlmError` o una promesa de uno de los dos, para probar qué pasa mientras no llega. La última
   * respuesta de una tarea se repite.
   */
  reply(task: string, ...replies: unknown[]): this {
    this.replies.set(task, replies);
    return this;
  }

  async generate<T>(request: LlmRequest<T>): Promise<LlmResult<T>> {
    this.requests.push(request);
    if (!this.configured) throw new LlmError('not_configured');
    const queue = this.replies.get(request.task);
    if (!queue?.length) throw new Error(`Falta una respuesta del LLM falso para «${request.task}»`);
    const reply = await unlessAborted(queue.length > 1 ? queue.shift() : queue[0], requestSignal(request));
    if (reply instanceof LlmError) throw reply;
    let value: T;
    try {
      value = request.output.parse(JSON.parse(JSON.stringify(reply)));
    } catch (error) {
      throw error instanceof LlmValidationError ? new LlmError('invalid_output') : error;
    }
    return {
      value,
      provider: 'anthropic',
      model: 'fake',
      usage: { inputTokens: 0, outputTokens: 0 },
      durationMs: 0,
      attempts: 1,
    };
  }

  async check(): Promise<LlmCheck> {
    return { models: [], error: null };
  }
}

function unlessAborted(reply: unknown, signal: AbortSignal): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const abort = () => reject(new LlmError(abortCode(signal)));
    if (signal.aborted) abort();
    signal.addEventListener('abort', abort, { once: true });
    Promise.resolve(reply).then(resolve, reject);
  });
}
