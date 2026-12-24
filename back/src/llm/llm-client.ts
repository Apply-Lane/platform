import type { LlmError } from './llm-error.js';

export const LLM_PROVIDERS = ['anthropic'] as const;
export type LlmProvider = (typeof LLM_PROVIDERS)[number];

/** Una unión con un solo caso por ahora: el plan de ChatGPT suma el suyo (ADR-0008 §4). */
export type LlmCredential = { type: 'api_key'; apiKey: string };

export type JsonSchema = Record<string, unknown>;

export interface LlmOutput<T> {
  /** Con las restricciones de ADR-0008: `additionalProperties: false`, todo en `required` y sin límites de largo. */
  schema: JsonSchema;
  /** Tira si el valor no sirve. El modelo recibe el mensaje en el reintento. */
  parse(value: unknown): T;
}

export interface LlmRequest<T> {
  accountId: string;
  /** Nombra el pedido en los logs: `job-posting.extract`. */
  task: string;
  instructions: string;
  input: string;
  output: LlmOutput<T>;
  maxOutputTokens: number;
  effort: 'low' | 'medium';
  signal?: AbortSignal;
}

export interface LlmUsage {
  inputTokens: number;
  outputTokens: number;
}

export interface LlmResult<T> {
  value: T;
  provider: LlmProvider;
  model: string;
  usage: LlmUsage;
  durationMs: number;
  attempts: number;
}

export interface LlmModel {
  id: string;
  name: string;
}

export interface LlmConfig {
  provider: LlmProvider;
  credential: LlmCredential;
  /** `null` prueba solo la credencial. */
  model: string | null;
}

export interface LlmCheck {
  models: LlmModel[];
  error: LlmError | null;
}

/** También es el token de Nest. Los tests lo reemplazan por `FakeLlmClient`. */
export abstract class LlmClient {
  /** Usa la configuración guardada de la cuenta. Todo error es un `LlmError`. */
  abstract generate<T>(request: LlmRequest<T>): Promise<LlmResult<T>>;

  /** Prueba una configuración sin guardarla y sin gastar tokens. Nunca tira. */
  abstract check(config: LlmConfig): Promise<LlmCheck>;
}
