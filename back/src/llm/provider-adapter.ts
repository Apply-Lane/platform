import type { JsonSchema, LlmCredential, LlmModel, LlmUsage } from './llm-client.js';

export interface CompletionRequest {
  model: string;
  instructions: string;
  input: string;
  schema: JsonSchema;
  maxOutputTokens: number;
  effort: 'low' | 'medium';
  timeoutMs: number;
  signal?: AbortSignal;
}

export interface Completion {
  /** `null` si el proveedor avisó que la respuesta no cumple el esquema. */
  text: string | null;
  usage: LlmUsage;
}

/** Un proveedor. Todo lo que tira es un `LlmError`. */
export interface ProviderAdapter {
  complete(credential: LlmCredential, request: CompletionRequest): Promise<Completion>;

  /** Solo los modelos que aceptan lo que pide `complete`. */
  listModels(credential: LlmCredential, signal: AbortSignal): Promise<LlmModel[]>;
}
