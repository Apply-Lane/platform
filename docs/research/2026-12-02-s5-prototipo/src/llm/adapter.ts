// PROTOTYPE (spike S5, #11): throwaway, not product code.
import type { JsonSchema, LlmSettings, LlmUsage } from './llm-client.js';

export interface CompletionRequest {
  name: string;
  schema: JsonSchema;
  instructions: string;
  input: string;
  maxOutputTokens: number;
  effort: 'low' | 'medium';
  signal?: AbortSignal;
  timeoutMs: number;
}

export interface Completion {
  text: string;
  usage: LlmUsage;
  stop: 'end' | 'length' | 'refusal' | 'context';
  loadMs?: number;
}

export interface LlmAdapter {
  complete(settings: LlmSettings, request: CompletionRequest): Promise<Completion>;
  listModels(settings: LlmSettings, signal: AbortSignal): Promise<string[]>;
}

export const TIMEOUTS = {
  cloudRequestMs: 120_000,
  localRequestMs: 600_000,
  checkMs: 10_000,
};
