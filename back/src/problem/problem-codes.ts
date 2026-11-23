/**
 * Todos los `code` de error de la API, en un solo lugar. Cada ticket suma acá
 * los suyos. El `code` es el contrato con el front: no se renombra una vez
 * publicado. `title` y `detail` son para quien lee la respuesta cruda; el texto
 * que ve el usuario lo arma el front a partir del `code`.
 */
export const PROBLEMS = {
  bad_request: {
    status: 400,
    title: 'Pedido inválido',
    detail: 'El pedido no se pudo interpretar.',
  },
  validation_failed: {
    status: 400,
    title: 'Datos inválidos',
    detail: 'Hay campos con problemas.',
  },
  not_found: {
    status: 404,
    title: 'No encontrado',
    detail: 'El recurso pedido no existe.',
  },
  conflict: {
    status: 409,
    title: 'Conflicto',
    detail: 'Ya existe un recurso con ese valor.',
  },
  payload_too_large: {
    status: 413,
    title: 'Pedido demasiado grande',
    detail: 'El cuerpo del pedido supera el tamaño máximo.',
  },
  internal_error: {
    status: 500,
    title: 'Error inesperado',
    detail: 'Ocurrió un error inesperado.',
  },
  service_unavailable: {
    status: 503,
    title: 'Servicio no disponible',
    detail: 'El back no puede atender el pedido ahora.',
  },
} as const satisfies Record<string, { status: number; title: string; detail: string }>;

export type ProblemCode = keyof typeof PROBLEMS;
export const PROBLEM_CODES = Object.keys(PROBLEMS) as ProblemCode[];

/** Qué problema tiene un campo en un error `validation_failed`. */
export const FIELD_PROBLEMS = {
  unknown: 'El campo no existe.',
  required: 'Falta este campo.',
  invalid: 'El valor no es válido.',
  too_short: 'El valor es más corto que el mínimo.',
  too_long: 'El valor supera el largo máximo.',
} as const;

export type FieldProblemCode = keyof typeof FIELD_PROBLEMS;
export const FIELD_PROBLEM_CODES = Object.keys(FIELD_PROBLEMS) as FieldProblemCode[];
