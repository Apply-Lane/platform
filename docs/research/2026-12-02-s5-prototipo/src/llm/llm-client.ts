// PROTOTYPE (spike S5, #11): throwaway, not product code.

export type JsonSchema = Record<string, unknown>;

export type LlmProviderName = 'anthropic' | 'openai' | 'ollama';

export interface LlmSettings {
  provider: LlmProviderName;
  model: string;
  apiKey?: string;
  baseUrl?: string;
}

export interface LlmOutput<T> {
  name: string;
  schema: JsonSchema;
  parse(value: unknown): T;
}

export interface LlmRequest<T> {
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
  provider: LlmProviderName;
  model: string;
  usage: LlmUsage;
  durationMs: number;
  attempts: number;
  invalidAttempts: string[];
  loadMs?: number;
}

export interface LlmCheck {
  ok: boolean;
  provider: LlmProviderName;
  model: string;
  durationMs: number;
  error?: LlmErrorView;
}

export const LLM_ERROR_CODES = [
  'not_configured',
  'invalid_credentials',
  'permission_denied',
  'quota_exceeded',
  'model_not_found',
  'rate_limited',
  'unavailable',
  'unreachable',
  'timeout',
  'cancelled',
  'context_exceeded',
  'output_truncated',
  'refused',
  'invalid_output',
  'provider_error',
] as const;

export type LlmErrorCode = (typeof LLM_ERROR_CODES)[number];

const RETRYABLE: ReadonlySet<LlmErrorCode> = new Set(['rate_limited', 'unavailable', 'unreachable', 'timeout', 'invalid_output']);

export interface LlmErrorView {
  code: LlmErrorCode;
  retryable: boolean;
  message: string;
  providerStatus?: number;
  providerType?: string;
  retryAfterSeconds?: number;
}

export class LlmError extends Error {
  readonly retryable: boolean;

  constructor(
    readonly code: LlmErrorCode,
    readonly detail: { providerStatus?: number; providerType?: string; retryAfterSeconds?: number; cause?: unknown } = {},
  ) {
    super(code, { cause: detail.cause });
    this.retryable = RETRYABLE.has(code);
  }

  view(): LlmErrorView {
    return {
      code: this.code,
      retryable: this.retryable,
      message: LLM_ERROR_MESSAGES[this.code],
      providerStatus: this.detail.providerStatus,
      providerType: this.detail.providerType,
      retryAfterSeconds: this.detail.retryAfterSeconds,
    };
  }
}

export const LLM_ERROR_MESSAGES: Record<LlmErrorCode, string> = {
  not_configured: 'No hay un LLM configurado. Configuralo en Cuenta › LLM.',
  invalid_credentials: 'El proveedor rechazó la API key. Revisala o generá una nueva en la consola del proveedor.',
  permission_denied: 'La API key es válida pero no tiene permiso para este modelo o esta operación. Revisá los permisos de la key en la consola del proveedor.',
  quota_exceeded: 'La cuenta del proveedor no tiene saldo o llegó a su tope de gasto. Cargá crédito o subí el tope en la consola del proveedor.',
  model_not_found: 'El proveedor no tiene ese modelo, o tu cuenta no puede usarlo. Elegí otro modelo de la lista.',
  rate_limited: 'El proveedor está limitando los pedidos de tu cuenta. Probá de nuevo en un rato.',
  unavailable: 'El proveedor está caído o sobrecargado. Probá de nuevo en unos minutos.',
  unreachable: 'No se pudo conectar con el proveedor. Revisá tu conexión, o que Ollama esté abierto y en la dirección configurada.',
  timeout: 'El proveedor no respondió a tiempo. Probá de nuevo; con un modelo local, la primera vez tarda más porque lo carga en memoria.',
  cancelled: 'Se canceló el pedido.',
  context_exceeded: 'El CV y la oferta juntos no entran en el contexto del modelo. Probá con un modelo de más contexto o acortá la oferta.',
  output_truncated: 'La respuesta del modelo quedó cortada. Probá de nuevo o con otro modelo.',
  refused: 'El modelo se negó a responder este pedido.',
  invalid_output: 'El modelo respondió con un formato que no se pudo usar. Probá de nuevo o con otro modelo.',
  provider_error: 'El proveedor devolvió un error inesperado. Probá de nuevo; si sigue, avisanos.',
};

export abstract class LlmClient {
  abstract generate<T>(request: LlmRequest<T>): Promise<LlmResult<T>>;

  abstract check(settings: LlmSettings, signal?: AbortSignal): Promise<LlmCheck>;
}
