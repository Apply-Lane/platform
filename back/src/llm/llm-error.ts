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
  'session_expired',
  'plan_quota_exceeded',
  'plan_not_eligible',
  'plan_permission_denied',
  'provider_error',
] as const;

export type LlmErrorCode = (typeof LLM_ERROR_CODES)[number];

/** Impiden usar el plan de ChatGPT, y traer los modelos no los ve: aparecen al pedir, y los saca un pedido que sale bien. */
const PLAN_USE_PROBLEMS: readonly LlmErrorCode[] = [
  'plan_quota_exceeded',
  'plan_not_eligible',
  'plan_permission_denied',
];

/** Dicen algo de la cuenta de ChatGPT, no de un pedido. */
export const ACCOUNT_PROBLEMS: readonly LlmErrorCode[] = ['session_expired', ...PLAN_USE_PROBLEMS];

/** Lo que queda anotado después de probar la conexión. */
export function problemAfterCheck(known: LlmErrorCode | null, found: LlmErrorCode | null): LlmErrorCode | null {
  if (found !== null && ACCOUNT_PROBLEMS.includes(found)) return found;
  return known !== null && PLAN_USE_PROBLEMS.includes(known) ? known : found;
}

const RETRYABLE: readonly LlmErrorCode[] = ['rate_limited', 'unavailable', 'unreachable', 'timeout', 'invalid_output'];

/** Lo tira el `parse` de un pedido si el valor no sirve. El modelo recibe el mensaje en el reintento. */
export class LlmValidationError extends Error {
  override name = 'LlmValidationError';
}

/** Lo único del error del proveedor que se conserva: su mensaje puede repetir la API key o el contenido. */
export interface ProviderDetail {
  status?: number;
  code?: string;
  /** El campo del pedido que rechazó, si lo dice. */
  param?: string;
}

/** Es texto que manda el proveedor: solo se guarda si tiene forma de código o de nombre de campo. */
export function providerDetail(status?: number, code?: unknown, param?: unknown): ProviderDetail {
  return {
    ...(status !== undefined && { status }),
    ...(isIdentifier(code) && { code }),
    ...(isIdentifier(param) && { param }),
  };
}

const isIdentifier = (value: unknown): value is string => typeof value === 'string' && /^[a-z0-9_.]{1,60}$/.test(value);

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
