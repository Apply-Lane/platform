// PROTOTYPE (spike S5, #11): provokes each failure per provider and records what the SDK throws and how it is translated.
import 'reflect-metadata';
import { appendFileSync } from 'node:fs';
import Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';
import { AnthropicAdapter } from './llm/anthropic.adapter.js';
import { OllamaAdapter } from './llm/ollama.adapter.js';
import { OpenAiAdapter } from './llm/openai.adapter.js';
import type { CompletionRequest, LlmAdapter } from './llm/adapter.js';
import { LlmError, type LlmSettings } from './llm/llm-client.js';

const RESULTS = process.env.RESULTS ?? '/results/errors.jsonl';
const only = process.env.SCENARIOS?.split(',');
const SCHEMA = { type: 'object', additionalProperties: false, required: ['answer'], properties: { answer: { type: 'string' } } };
const base = (over: Partial<CompletionRequest> = {}): CompletionRequest => ({
  name: 'probe',
  schema: SCHEMA,
  instructions: 'Answer in JSON.',
  input: 'Say hello.',
  maxOutputTokens: 2000,
  effort: 'low',
  timeoutMs: 60_000,
  ...over,
});

const anthropicKey = process.env.ANTHROPIC_API_KEY ?? '';
const ollamaUrl = process.env.OLLAMA_URL ?? 'http://host.docker.internal:11434';
const ollamaModel = process.env.OLLAMA_MODEL ?? 'qwen3:8b';
const longText = (words: number) => Array.from({ length: words }, (_, i) => `word${i % 997}`).join(' ');

type Scenario = { id: string; adapter: LlmAdapter; settings: LlmSettings; request?: CompletionRequest; abortAfterMs?: number; list?: boolean };

const anthropic = new AnthropicAdapter();
const openai = new OpenAiAdapter();
const ollama = new OllamaAdapter();
const A = (over: Partial<LlmSettings> = {}): LlmSettings => ({ provider: 'anthropic', model: 'claude-haiku-5-5', apiKey: anthropicKey, ...over });
const O = (over: Partial<LlmSettings> = {}): LlmSettings => ({ provider: 'openai', model: 'gpt-6-luna', apiKey: process.env.OPENAI_API_KEY ?? 'sk-proj-invalid-key-for-spike', ...over });
const L = (over: Partial<LlmSettings> = {}): LlmSettings => ({ provider: 'ollama', model: ollamaModel, baseUrl: ollamaUrl, ...over });

const scenarios: Scenario[] = [
  { id: 'anthropic.ok', adapter: anthropic, settings: A() },
  { id: 'anthropic.check_ok', adapter: anthropic, settings: A(), list: true },
  { id: 'anthropic.invalid_key', adapter: anthropic, settings: A({ apiKey: 'sk-ant-api03-invalid-key-for-spike' }) },
  { id: 'anthropic.check_invalid_key', adapter: anthropic, settings: A({ apiKey: 'sk-ant-api03-invalid-key-for-spike' }), list: true },
  { id: 'anthropic.model_not_found', adapter: anthropic, settings: A({ model: 'claude-does-not-exist-1' }) },
  { id: 'anthropic.connection_refused', adapter: anthropic, settings: A({ baseUrl: 'http://127.0.0.1:9' }) },
  { id: 'anthropic.dns', adapter: anthropic, settings: A({ baseUrl: 'https://api.anthropic.invalid' }) },
  { id: 'anthropic.timeout', adapter: anthropic, settings: A(), request: base({ timeoutMs: 300 }) },
  { id: 'anthropic.cancelled', adapter: anthropic, settings: A(), abortAfterMs: 300 },
  { id: 'anthropic.output_truncated', adapter: anthropic, settings: A(), request: base({ maxOutputTokens: 5, input: 'Write a 300-word story in the answer field.' }) },
  { id: 'anthropic.context_exceeded', adapter: anthropic, settings: A(), request: base({ input: longText(1_300_000) }) },
  { id: 'openai.invalid_key', adapter: openai, settings: O() },
  { id: 'openai.check_invalid_key', adapter: openai, settings: O(), list: true },
  { id: 'openai.connection_refused', adapter: openai, settings: O({ baseUrl: 'http://127.0.0.1:9' }) },
  { id: 'openai.dns', adapter: openai, settings: O({ baseUrl: 'https://api.openai.invalid/v1' }) },
  { id: 'openai.timeout', adapter: openai, settings: O(), request: base({ timeoutMs: 50 }) },
  { id: 'openai.cancelled', adapter: openai, settings: O(), abortAfterMs: 50 },
  { id: 'ollama.ok', adapter: ollama, settings: L() },
  { id: 'ollama.check_ok', adapter: ollama, settings: L(), list: true },
  { id: 'ollama.localhost_from_container', adapter: ollama, settings: L({ baseUrl: 'http://localhost:11434' }), list: true },
  { id: 'ollama.dns', adapter: ollama, settings: L({ baseUrl: 'http://ollama.invalid:11434' }), list: true },
  { id: 'ollama.model_not_found', adapter: ollama, settings: L({ model: 'does-not-exist:1b' }) },
  { id: 'ollama.timeout', adapter: ollama, settings: L(), request: base({ timeoutMs: 500, input: 'Write a 300-word story in the answer field.' }) },
  { id: 'ollama.cancelled', adapter: ollama, settings: L(), request: base({ input: 'Write a 300-word story in the answer field.' }), abortAfterMs: 500 },
  { id: 'ollama.output_truncated', adapter: ollama, settings: L(), request: base({ maxOutputTokens: 5, input: 'Write a 300-word story in the answer field.' }) },
  { id: 'ollama.context_exceeded', adapter: ollama, settings: L(), request: base({ input: longText(60_000) }) },
];

for (const scenario of scenarios.filter((s) => !only || only.some((prefix) => s.id.startsWith(prefix)))) {
  const controller = new AbortController();
  if (scenario.abortAfterMs) setTimeout(() => controller.abort(), scenario.abortAfterMs);
  const started = performance.now();
  const row: Record<string, unknown> = { at: new Date().toISOString(), id: scenario.id };
  try {
    if (scenario.list) {
      const models = await scenario.adapter.listModels(scenario.settings, AbortSignal.timeout(10_000));
      Object.assign(row, { outcome: 'ok', models: models.length });
    } else {
      const completion = await scenario.adapter.complete(scenario.settings, { ...(scenario.request ?? base()), signal: controller.signal });
      Object.assign(row, { outcome: 'ok', stop: completion.stop, usage: completion.usage, text: completion.text.slice(0, 80), loadMs: completion.loadMs });
    }
  } catch (error) {
    const llm = error as LlmError;
    const cause = llm instanceof LlmError ? llm.detail.cause : error;
    Object.assign(row, {
      outcome: 'error',
      code: llm instanceof LlmError ? llm.code : 'unmapped',
      retryable: llm instanceof LlmError ? llm.retryable : undefined,
      providerStatus: llm instanceof LlmError ? llm.detail.providerStatus : undefined,
      providerType: llm instanceof LlmError ? llm.detail.providerType : undefined,
      sdkClass: (cause as Error)?.constructor?.name,
      sdkMessage: String((cause as Error)?.message ?? cause).replace(/sk-[A-Za-z0-9_-]+/g, 'sk-…').slice(0, 220),
      causeCode: ((cause as { cause?: { code?: string; cause?: { code?: string } } })?.cause?.code ?? (cause as { cause?: { cause?: { code?: string } } })?.cause?.cause?.code),
    });
  }
  row.durationMs = Math.round(performance.now() - started);
  appendFileSync(RESULTS, JSON.stringify(row) + '\n');
  console.log(JSON.stringify(row));
}

void Anthropic;
void OpenAI;
