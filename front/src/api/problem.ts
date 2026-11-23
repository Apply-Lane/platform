import type { components } from './schema';

/** El error de la API, con la forma única que define el back (`ProblemDto`). */
export type Problem = components['schemas']['ProblemDto'];
type ProblemCode = components['schemas']['ProblemCode'];
type FieldProblemCode = components['schemas']['FieldProblemCode'];

/** Lo que se le muestra al usuario: un texto general y, si los hay, uno por campo. */
export interface ErrorText {
  message: string;
  /** Texto por campo, con el nombre que usa la API (`name`, `items.0.title`). */
  fields: Record<string, string>;
}

/**
 * Un texto por cada `code` del back, con el tono de la dirección de diseño
 * (§13): qué pasó y qué hacer, sin culpar. El tipo obliga a sumar el texto
 * cuando el back suma un `code` (después de `npm run api:sync`).
 */
const messages: Record<ProblemCode, string> = {
  bad_request: 'No pudimos procesar el pedido. Recargá la página y volvé a intentar.',
  validation_failed: 'Hay datos para revisar. Corregí los campos marcados y volvé a intentar.',
  not_found: 'No encontramos lo que buscabas. Puede que se haya borrado: volvé atrás y probá de nuevo.',
  conflict: 'Ya existe uno con ese valor. Cambialo y volvé a intentar.',
  payload_too_large: 'El contenido es demasiado grande para guardarlo. Acortalo y volvé a intentar.',
  internal_error: 'Algo falló en Apply Lane. Probá de nuevo en unos segundos.',
};

const fieldMessages: Record<FieldProblemCode, string> = {
  unknown: 'No pudimos guardar este campo. Recargá la página y volvé a intentar.',
  required: 'Completá este campo.',
  invalid: 'El valor no es válido. Revisalo y volvé a intentar.',
  too_short: 'Es demasiado corto. Completalo y volvé a intentar.',
  too_long: 'Es demasiado largo. Acortalo y volvé a intentar.',
};

const UNREACHABLE = 'No se pudo conectar con Apply Lane. Revisá que la app esté levantada y volvé a intentar.';

function isProblem(value: unknown): value is Problem {
  return typeof value === 'object' && value !== null && 'code' in value && typeof value.code === 'string';
}

/** Un pedido a la API que el back respondió con error. Lleva el cuerpo tal como llegó. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {
    super(isProblem(body) ? `${status} ${body.code}: ${body.detail}` : `El back respondió ${status}`);
    this.name = 'ApiError';
  }
}

/**
 * La única forma de convertir un error en texto para la pantalla. Recibe lo
 * que haya fallado en un pedido a la API: el error tipado del back, un
 * `ApiError` o lo que tiró `fetch` cuando el back no respondió.
 */
export function describeError(error: unknown): ErrorText {
  const problem = error instanceof ApiError ? error.body : error;

  if (!isProblem(problem)) {
    // `fetch` tira un TypeError cuando no llega a conectarse.
    return { message: error instanceof TypeError ? UNREACHABLE : messages.internal_error, fields: {} };
  }

  const fields: Record<string, string> = {};
  for (const { field, code } of problem.errors ?? []) {
    fields[field] = fieldMessages[code] ?? fieldMessages.invalid;
  }
  return { message: messages[problem.code] ?? messages.internal_error, fields };
}

// Prueba descartable de P03: error de lint a propósito.
export function lintProbe() {
  const unused = 1;
  return 2;
}
