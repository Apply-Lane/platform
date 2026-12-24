import type { components } from './schema';

export type Problem = components['schemas']['ProblemDto'];
export type ProblemCode = components['schemas']['ProblemCode'];
type FieldProblemCode = components['schemas']['FieldProblemCode'];

export interface ErrorText {
  message: string;
  /** Texto por campo, con el nombre que usa la API (`name`, `items.0.title`). */
  fields: Record<string, string>;
}

const messages: Record<ProblemCode, string> = {
  bad_request: 'No pudimos procesar el pedido. Recargá la página y volvé a intentar.',
  validation_failed: 'Hay datos para revisar. Corregí los campos marcados y volvé a intentar.',
  not_found: 'No encontramos lo que buscabas. Puede que se haya borrado: volvé atrás y probá de nuevo.',
  conflict: 'Ya existe uno con ese valor. Cambialo y volvé a intentar.',
  payload_too_large: 'El contenido es demasiado grande para guardarlo. Acortalo y volvé a intentar.',
  unsupported_media_type: 'No pudimos procesar el pedido. Recargá la página y volvé a intentar.',
  cross_site_request: 'El pedido llegó desde otra página. Abrí Apply Lane y volvé a intentar.',
  internal_error: 'Algo falló en Apply Lane. Probá de nuevo en unos segundos.',
  service_unavailable: 'Apply Lane no puede atender el pedido ahora. Probá de nuevo en unos segundos.',
  job_posting_without_text:
    'La oferta no tiene texto y no hay con qué comparar el CV. Cargala de nuevo con el texto y volvé a intentar.',
  llm_not_configured: 'No hay un LLM configurado. Configuralo en Cuenta › LLM y volvé a intentar.',
  llm_settings_changed:
    'La configuración cambió mientras probábamos la conexión, y no guardamos lo tuyo. Revisá los datos y volvé a guardar.',
  llm_invalid_credentials: 'La clave no es válida. Revisá que esté completa y volvé a probar la conexión.',
  llm_permission_denied:
    'La clave no tiene permiso para usar este modelo. Revisá sus permisos en la consola del proveedor o elegí otro modelo.',
  llm_quota_exceeded:
    'Tu cuenta del proveedor no tiene saldo o llegó a su tope de gasto. Cargá crédito o subí el tope en su consola.',
  llm_model_not_found: 'El proveedor no ofrece ese modelo para tu cuenta. Elegí otro de la lista.',
  llm_rate_limited: 'El proveedor recibió demasiados pedidos de tu cuenta. Esperá un minuto y volvé a intentar.',
  llm_unavailable: 'El proveedor está caído o sobrecargado. Probá de nuevo en unos minutos.',
  llm_unreachable: 'Sin conexión con el proveedor. Revisá tu conexión a internet y volvé a intentar.',
  llm_timeout: 'El proveedor tardó demasiado en responder. Probá de nuevo en unos minutos.',
  llm_cancelled: 'Se canceló el pedido. Volvé a intentar cuando quieras.',
  llm_context_exceeded: 'El texto es demasiado largo para el modelo. Acortalo o elegí otro modelo en Cuenta › LLM.',
  llm_output_truncated: 'La respuesta del modelo llegó cortada. Volvé a intentar o elegí otro modelo en Cuenta › LLM.',
  llm_refused: 'El modelo no quiso responder este pedido. Revisá el texto o elegí otro modelo en Cuenta › LLM.',
  llm_invalid_output:
    'El modelo respondió algo que no pudimos usar. Volvé a intentar o elegí otro modelo en Cuenta › LLM.',
  llm_provider_error: 'El proveedor devolvió un error inesperado. Probá de nuevo en unos minutos.',
  llm_session_expired: 'Tu sesión de ChatGPT venció. Volvé a conectarla en Cuenta › LLM.',
  llm_plan_quota_exceeded:
    'Llegaste al límite de uso de tu plan de ChatGPT. Esperá a que se renueve o revisá tu uso en ChatGPT.',
  llm_plan_not_eligible:
    'El plan de tu cuenta de ChatGPT no se puede usar en Apply Lane. Entrá con otra cuenta o usá una API key de Claude.',
  llm_plan_permission_denied:
    'ChatGPT no dejó que Apply Lane use tu plan. Volvé a conectar la cuenta en Cuenta › LLM y aceptá el permiso.',
  pdf_unavailable:
    'No pudimos generar el PDF: el servicio que lo arma no responde. Revisá que la app esté levantada completa y volvé a intentar.',
  pdf_busy: 'Hay demasiados PDF en espera. Probá de nuevo en unos segundos.',
  pdf_timeout: 'El PDF tardó demasiado en generarse. Volvé a intentar; si pasa de nuevo, acortá el contenido.',
  pdf_too_large: 'El contenido es demasiado grande para exportarlo. Acortalo y volvé a intentar.',
  pdf_failed: 'No pudimos generar el PDF. Volvé a intentar; si pasa de nuevo, revisá el contenido del CV.',
};

const fieldMessages: Record<FieldProblemCode, string> = {
  unknown: 'No pudimos guardar este campo. Recargá la página y volvé a intentar.',
  required: 'Completá este campo.',
  invalid: 'El valor no es válido. Revisalo y volvé a intentar.',
  too_short: 'Es demasiado corto. Completalo y volvé a intentar.',
  too_long: 'Es demasiado largo. Acortalo y volvé a intentar.',
};

const UNREACHABLE = 'No se pudo conectar con Apply Lane. Revisá que la app esté levantada y volvé a intentar.';

export function isProblem(value: unknown): value is Problem {
  return typeof value === 'object' && value !== null && 'code' in value && typeof value.code === 'string';
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {
    super(isProblem(body) ? `${status} ${body.code}: ${body.detail}` : `El back respondió ${status}`);
    this.name = 'ApiError';
  }
}

export function problemOf(error: unknown): Problem | undefined {
  const problem = error instanceof ApiError ? error.body : error;
  return isProblem(problem) ? problem : undefined;
}

export function describeError(error: unknown): ErrorText {
  const problem = problemOf(error);

  if (!problem) {
    // `fetch` tira un TypeError cuando no llega a conectarse.
    return { message: error instanceof TypeError ? UNREACHABLE : messages.internal_error, fields: {} };
  }

  const fields: Record<string, string> = {};
  for (const { field, code } of problem.errors ?? []) {
    fields[field] = fieldMessages[code] ?? fieldMessages.invalid;
  }
  return { message: messages[problem.code] ?? messages.internal_error, fields };
}
