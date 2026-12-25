import type { LlmError } from './llm-error.js';

export const LLM_PROVIDERS = ['anthropic', 'openai'] as const;
export type LlmProvider = (typeof LLM_PROVIDERS)[number];

/** Con el plan de ChatGPT no viaja ningún token: vencen, y los da `ChatGptSessions` en cada pedido (ADR-0008 §4). */
export type LlmCredential = { type: 'api_key'; apiKey: string } | { type: 'chatgpt_plan'; accountId: string };

export type JsonSchema = Record<string, unknown>;

export interface LlmOutput<T> {
  /** Con las restricciones de ADR-0008: `additionalProperties: false`, todo en `required` y sin límites de largo. */
  schema: JsonSchema;
  /** Tira un `LlmValidationError` si el valor no sirve. Cualquier otro error se propaga sin reintentar. */
  parse(value: unknown): T;
}

export interface LlmRequest<T> {
  accountId: string;
  /** Nombra el pedido en los logs: `job-posting.extract`. */
  task: string;
  instructions: string;
  /** Un dato nuevo que sale hacia el proveedor se suma a lo que dice `front/src/llm/llm-privacy.tsx`. */
  input: string;
  output: LlmOutput<T>;
  /** Incluye los tokens de razonamiento: un valor ajustado a la respuesta termina en `output_truncated`. */
  maxOutputTokens: number;
  effort: 'low' | 'medium';
  signal?: AbortSignal;
  /** Para todo el pedido, con esperas y reintentos. Sin él puede tardar lo que pida el `retry-after` del proveedor. */
  timeoutMs?: number;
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
  /** Usa la configuración guardada de la cuenta. Todo error es un `LlmError`, salvo una falla de `parse`. */
  abstract generate<T>(request: LlmRequest<T>): Promise<LlmResult<T>>;

  /** Prueba una configuración sin guardarla y sin gastar tokens. Nunca tira. */
  abstract check(config: LlmConfig): Promise<LlmCheck>;
}
