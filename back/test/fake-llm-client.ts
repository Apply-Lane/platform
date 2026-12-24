import { LlmClient, LlmError, type LlmCheck, type LlmRequest, type LlmResult } from '../src/llm/index.js';

/** El LLM en memoria: contesta lo que se le cargó para cada tarea, y lo valida con el `parse` del pedido. */
export class FakeLlmClient extends LlmClient {
  readonly requests: LlmRequest<unknown>[] = [];
  private readonly replies = new Map<string, unknown[]>();
  configured = true;

  /** Un valor o un `LlmError`. La última respuesta de una tarea se repite. */
  reply(task: string, ...replies: unknown[]): this {
    this.replies.set(task, replies);
    return this;
  }

  async generate<T>(request: LlmRequest<T>): Promise<LlmResult<T>> {
    this.requests.push(request);
    if (!this.configured) throw new LlmError('not_configured');
    if (request.signal?.aborted) throw new LlmError('cancelled');
    const queue = this.replies.get(request.task);
    if (!queue?.length) throw new Error(`Falta una respuesta del LLM falso para «${request.task}»`);
    const reply = queue.length > 1 ? queue.shift() : queue[0];
    if (reply instanceof LlmError) throw reply;
    let value: T;
    try {
      value = request.output.parse(JSON.parse(JSON.stringify(reply)));
    } catch {
      throw new LlmError('invalid_output');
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
