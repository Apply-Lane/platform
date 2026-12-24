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
  internal_error: 'Algo falló en Apply Lane. Probá de nuevo en unos segundos.',
  service_unavailable: 'Apply Lane no puede atender el pedido ahora. Probá de nuevo en unos segundos.',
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
