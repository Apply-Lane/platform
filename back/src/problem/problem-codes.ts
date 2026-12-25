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
  job_posting_without_text: {
    status: 422,
    title: 'Oferta sin texto',
    detail: 'La oferta no tiene texto para analizar.',
  },
  payload_too_large: {
    status: 413,
    title: 'Pedido demasiado grande',
    detail: 'El cuerpo del pedido supera el tamaño máximo.',
  },
  unsupported_media_type: {
    status: 415,
    title: 'Formato no admitido',
    detail: 'El cuerpo del pedido tiene que ser JSON.',
  },
  cross_site_request: {
    status: 403,
    title: 'Pedido de otro sitio',
    detail: 'La API no atiende pedidos de otras páginas del navegador.',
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
  llm_not_configured: {
    status: 409,
    title: 'LLM no configurado',
    detail: 'La cuenta no tiene un LLM configurado.',
  },
  llm_settings_changed: {
    status: 409,
    title: 'La configuración cambió',
    detail: 'La configuración del LLM cambió mientras se probaba esta. No se guardó.',
  },
  llm_invalid_credentials: {
    status: 502,
    title: 'Credencial rechazada',
    detail: 'El proveedor del LLM rechazó la API key.',
  },
  llm_permission_denied: {
    status: 502,
    title: 'Sin permiso en el proveedor',
    detail: 'La API key no tiene permiso para este pedido.',
  },
  llm_quota_exceeded: {
    status: 502,
    title: 'Sin saldo en el proveedor',
    detail: 'La cuenta del proveedor no tiene saldo o llegó a su tope de gasto.',
  },
  llm_model_not_found: {
    status: 502,
    title: 'Modelo no encontrado',
    detail: 'El proveedor no ofrece ese modelo para esta cuenta.',
  },
  llm_rate_limited: {
    status: 503,
    title: 'Demasiados pedidos al proveedor',
    detail: 'El proveedor está limitando los pedidos de la cuenta.',
  },
  llm_unavailable: {
    status: 503,
    title: 'Proveedor no disponible',
    detail: 'El proveedor del LLM está caído o sobrecargado.',
  },
  llm_unreachable: {
    status: 504,
    title: 'Sin conexión con el proveedor',
    detail: 'El back no pudo conectarse con el proveedor del LLM.',
  },
  llm_timeout: {
    status: 504,
    title: 'El proveedor no respondió a tiempo',
    detail: 'El proveedor del LLM tardó más que el tiempo máximo.',
  },
  llm_cancelled: {
    status: 503,
    title: 'Pedido cancelado',
    detail: 'El pedido al LLM se canceló.',
  },
  llm_context_exceeded: {
    status: 422,
    title: 'El pedido no entra en el modelo',
    detail: 'El texto supera el contexto del modelo.',
  },
  llm_output_truncated: {
    status: 502,
    title: 'Respuesta cortada',
    detail: 'La respuesta del modelo quedó cortada.',
  },
  llm_refused: {
    status: 422,
    title: 'El modelo no respondió',
    detail: 'El modelo se negó a responder el pedido.',
  },
  llm_invalid_output: {
    status: 502,
    title: 'Respuesta inválida del modelo',
    detail: 'La respuesta del modelo no tiene el formato pedido.',
  },
  llm_session_expired: {
    status: 409,
    title: 'Sesión de ChatGPT vencida',
    detail: 'Hay que volver a conectar la cuenta de ChatGPT.',
  },
  llm_plan_quota_exceeded: {
    status: 502,
    title: 'Cuota del plan agotada',
    detail: 'ChatGPT informó que se llegó al límite de uso del plan o de esta app.',
  },
  llm_plan_not_eligible: {
    status: 502,
    title: 'El plan no sirve',
    detail: 'La cuenta de ChatGPT no puede usar su plan en otras apps.',
  },
  llm_plan_permission_denied: {
    status: 502,
    title: 'Sin permiso para usar el plan',
    detail: 'ChatGPT rechazó el permiso para usar el plan en este pedido.',
  },
  llm_provider_error: {
    status: 502,
    title: 'Error del proveedor',
    detail: 'El proveedor del LLM devolvió un error inesperado.',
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
