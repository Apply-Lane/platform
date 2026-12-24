/** El `code` es el contrato con el front: no se renombra una vez publicado. */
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
  pdf_unavailable: {
    status: 503,
    title: 'PDF no disponible',
    detail: 'El servicio que genera el PDF no responde.',
  },
  pdf_busy: {
    status: 503,
    title: 'Demasiados PDF a la vez',
    detail: 'El servicio que genera el PDF tiene la cola llena.',
  },
  pdf_timeout: {
    status: 504,
    title: 'El PDF tardó demasiado',
    detail: 'El PDF no se terminó de generar dentro del tiempo máximo.',
  },
  pdf_too_large: {
    status: 413,
    title: 'Contenido demasiado grande para el PDF',
    detail: 'El HTML a imprimir supera el máximo de 2 MB.',
  },
  pdf_failed: {
    status: 500,
    title: 'No se pudo generar el PDF',
    detail: 'El servicio que genera el PDF falló con este contenido.',
  },
} as const satisfies Record<string, { status: number; title: string; detail: string }>;

export type ProblemCode = keyof typeof PROBLEMS;
export const PROBLEM_CODES = Object.keys(PROBLEMS) as ProblemCode[];

export const FIELD_PROBLEMS = {
  unknown: 'El campo no existe.',
  required: 'Falta este campo.',
  invalid: 'El valor no es válido.',
  too_short: 'El valor es más corto que el mínimo.',
  too_long: 'El valor supera el largo máximo.',
} as const;

export type FieldProblemCode = keyof typeof FIELD_PROBLEMS;
export const FIELD_PROBLEM_CODES = Object.keys(FIELD_PROBLEMS) as FieldProblemCode[];
