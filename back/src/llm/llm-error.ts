import { ProblemException } from '../problem/index.js';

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

const RETRYABLE: readonly LlmErrorCode[] = ['rate_limited', 'unavailable', 'unreachable', 'timeout', 'invalid_output'];

/** Lo tira el `parse` de un pedido si el valor no sirve. El modelo recibe el mensaje en el reintento. */
export class LlmValidationError extends Error {
  override name = 'LlmValidationError';
}

/** Lo único del error del proveedor que se conserva: su mensaje puede repetir la API key o el contenido. */
export interface ProviderDetail {
  status?: number;
  code?: string;
}

/** Si nadie lo atrapa, la respuesta es el problema `llm_<code>`. No lleva `cause`: terminaría en el log. */
export class LlmError extends ProblemException {
  readonly retryable: boolean;

  constructor(
    readonly code: LlmErrorCode,
    readonly provider: ProviderDetail = {},
  ) {
    super(`llm_${code}`);
    this.retryable = RETRYABLE.includes(code);
  }
}
