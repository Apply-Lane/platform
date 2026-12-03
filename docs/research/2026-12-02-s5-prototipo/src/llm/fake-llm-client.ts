// PROTOTYPE (spike S5, #11): throwaway, not product code.
import { LlmClient, LlmError, type LlmCheck, type LlmRequest, type LlmResult, type LlmSettings } from './llm-client.js';

type Reply = unknown | LlmError | ((request: LlmRequest<unknown>) => unknown);

export class FakeLlmClient extends LlmClient {
  readonly calls: { task: string; input: string }[] = [];
  private readonly replies = new Map<string, Reply[]>();
  configured = true;

  reply(task: string, ...replies: Reply[]) {
    this.replies.set(task, [...(this.replies.get(task) ?? []), ...replies]);
    return this;
  }

  // Returns the next canned reply for the task, run through the same parse as a real provider's JSON.
  async generate<T>(request: LlmRequest<T>): Promise<LlmResult<T>> {
    this.calls.push({ task: request.task, input: request.input });
    if (!this.configured) throw new LlmError('not_configured');
    if (request.signal?.aborted) throw new LlmError('cancelled');
    const queue = this.replies.get(request.task) ?? [];
    const next = queue.length > 1 ? queue.shift() : queue[0];
    if (next === undefined) throw new Error(`FakeLlmClient: no reply for task "${request.task}"`);
    if (next instanceof LlmError) throw next;
    const raw = typeof next === 'function' ? (next as (r: LlmRequest<unknown>) => unknown)(request as LlmRequest<unknown>) : next;
    let value: T;
    try {
      value = request.output.parse(JSON.parse(JSON.stringify(raw)));
    } catch (error) {
      throw new LlmError('invalid_output', { providerType: (error as Error).message });
    }
    return { value, provider: 'anthropic', model: 'fake', usage: { inputTokens: 0, outputTokens: 0 }, durationMs: 0, attempts: 1, invalidAttempts: [] };
  }

  async check(settings: LlmSettings): Promise<LlmCheck> {
    return { ok: this.configured, provider: settings.provider, model: settings.model, durationMs: 0 };
  }
}
