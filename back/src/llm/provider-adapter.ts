import type { JsonSchema, LlmCredential, LlmModel, LlmUsage } from './llm-client.js';
import type { LlmErrorCode } from './llm-error.js';

export interface CompletionRequest {
  model: string;
  instructions: string;
  input: string;
  schema: JsonSchema;
  maxOutputTokens: number;
  effort: 'low' | 'medium';
  /** De cada pedido HTTP. El tiempo máximo total llega en `signal`. */
  timeoutMs: number;
  signal: AbortSignal;
}

export interface Completion {
  /** `null` si el proveedor avisó que la respuesta no cumple el esquema. */
  text: string | null;
  /** Por qué no sirve una respuesta que el proveedor igual cobró. */
  stopped?: LlmErrorCode;
  usage: LlmUsage;
}

/** Un proveedor. Todo lo que tira es un `LlmError`. */
export interface ProviderAdapter {
  complete(credential: LlmCredential, request: CompletionRequest): Promise<Completion>;

  /** Solo los modelos que aceptan lo que pide `complete`. */
  listModels(credential: LlmCredential, signal: AbortSignal): Promise<LlmModel[]>;
}
