/* Apply Lane · datos de ejemplo para los mocks. Todo es ficticio: la usuaria, las empresas, las ofertas y las fechas.
   El copy de las pantallas se edita acá; las pantallas solo lo ordenan. Vocabulario según GLOSSARY.md. */

window.AL = {
  sample: 'Datos de ejemplo, nada es real',

  user: {
    name: 'Camila Ferreyra',
    initials: 'CF',
    email: 'camila.ferreyra@ejemplo.com',
    llm: { provider: 'Claude', model: 'Claude Sonnet 4.5', status: 'conectado' }
  },

  /* Navegación del shell. Inicio no tiene pantalla propia en el MVP; lleva al tablero (supuesto, ver reporte). */
  nav: [
    { id: 'inicio', label: 'Inicio', icon: 'house', href: 'd-postulaciones.html' },
    { id: 'cvs', label: 'CVs base', icon: 'file', href: 'd-cvs.html', count: 3 },
    { id: 'ofertas', label: 'Ofertas', icon: 'briefcase', href: 'd-oferta.html', count: 9 },
    { id: 'postulaciones', label: 'Postulaciones', icon: 'kanban', href: 'd-postulaciones.html', count: 7 },
    { id: 'versiones', label: 'Versiones', icon: 'history', href: 'd-versiones.html', count: 7 },
    { id: 'cuenta', label: 'Cuenta', icon: 'gear', href: 'd-cuenta.html' }
  ],

  /* CVs base (§5.1) */
  baseCvs: [
    { id: 'bk-es', name: 'Backend · español', principal: true, lang: 'Español', edited: 'Editado hace 2 días', versions: 5, template: 'Clásico, una columna' },
    { id: 'bk-en', name: 'Backend · inglés', principal: false, lang: 'Inglés', edited: 'Editado el 27 oct', versions: 1, template: 'Clásico, una columna' },
    { id: 'dt-es', name: 'Datos · pasantía', principal: false, lang: 'Español', edited: 'Editado el 19 oct', versions: 1, template: 'Clásico, una columna' }
  ],

  /* Contenido del CV base principal, en la estructura tipada del ADR-0001 */
  cv: {
    name: 'Camila Ferreyra',
    headline: 'Estudiante de Ingeniería Informática · desarrollo backend',
    contact: { email: 'camila.ferreyra@ejemplo.com', phone: '+54 9 11 5523 8841', city: 'Buenos Aires, Argentina', github: 'github.com/camiferreyra' },
    summary: 'Estudiante de Ingeniería Informática con experiencia en desarrollo web.',
    experience: [
      {
        id: 'alm', company: 'Almendra Software', role: 'Pasante de desarrollo backend', period: 'mar 2025 – actualidad', city: 'Buenos Aires',
        bullets: [
          'Trabajé con bases de datos para la plataforma de clientes.',
          'Desarrollé endpoints REST en Node.js y Express para el módulo de facturación.',
          'Escribí pruebas unitarias con Jest; la cobertura del módulo pasó de 31 % a 78 %.'
        ]
      },
      {
        id: 'kio', company: 'Kiosco Digital', role: 'Ayudante de desarrollo (medio tiempo)', period: 'ago 2024 – feb 2025', city: 'Buenos Aires',
        bullets: [
          'Mantuve el catálogo de productos en Python y Django.',
          'Automaticé la carga de precios desde planillas con scripts en Python.'
        ]
      }
    ],
    education: [
      { school: 'UTN Buenos Aires', degree: 'Ingeniería Informática, 4.º año', period: '2022 – actualidad', note: '29 de 42 materias aprobadas' }
    ],
    skills: ['JavaScript', 'TypeScript', 'Node.js', 'Express', 'Python', 'Django', 'PostgreSQL', 'Git', 'Docker', 'Jest'],
    languages: [{ name: 'Español', level: 'nativo' }, { name: 'Inglés', level: 'B2' }]
  },

  /* Sugerencias del análisis de Nubix Pagos (§5.4). Cada una apunta a un elemento concreto. */
  suggestions: [
    {
      id: 's1', state: 'accepted', path: 'Experiencia › Almendra Software › bullet 1', target: 'exp-alm-0',
      was: 'Trabajé con bases de datos para la plataforma de clientes.',
      now: 'Diseñé y mantuve el esquema en PostgreSQL de la plataforma de clientes, con 40 mil usuarios activos.',
      why: 'La oferta pide PostgreSQL como obligatorio. El dato de usuarios ya está en tu CV base, en el resumen de Almendra.',
      decidedAt: '27 oct, 21:20'
    },
    {
      id: 's2', state: 'pending', path: 'Resumen', target: 'summary',
      was: 'Estudiante de Ingeniería Informática con experiencia en desarrollo web.',
      now: 'Estudiante de Ingeniería Informática (4.º año) con un año de experiencia en backend con Node.js y PostgreSQL. Busco un puesto junior en fintech.',
      why: 'La oferta menciona fintech y Node.js; los dos están en tu experiencia. Solo se reordena lo que ya decías.',
      opinionSample: 'No digas fintech: todavía no trabajé en una. Dejá «en una empresa de pagos».',
      adjusted: 'Estudiante de Ingeniería Informática (4.º año) con un año de experiencia en backend con Node.js y PostgreSQL. Busco un puesto junior en una empresa de pagos.'
    },
    {
      id: 's3', state: 'modified', path: 'Experiencia › Almendra Software › bullet 3', target: 'exp-alm-2',
      was: 'Escribí pruebas unitarias con Jest; la cobertura del módulo pasó de 31 % a 78 %.',
      proposed: 'Lideré la mejora de la cobertura de pruebas del módulo de facturación, de 31 % a 78 %, con Jest.',
      now: 'Subí la cobertura de pruebas del módulo de facturación de 31 % a 78 % con Jest, en coordinación con otra persona del equipo.',
      opinion: 'No lideré nada: fue en coordinación con otra persona del equipo.',
      why: 'La oferta pide pruebas automatizadas y valora iniciativa. El número ya estaba en tu bullet.',
      decidedAt: '27 oct, 21:24'
    },
    {
      id: 's4', state: 'rejected', path: 'Experiencia › Kiosco Digital › título del puesto', target: 'exp-kio-role',
      was: 'Ayudante de desarrollo (medio tiempo)',
      now: 'Desarrolladora junior (medio tiempo)',
      why: 'La oferta busca perfil junior y el título original suena a ayudantía.',
      decidedAt: '27 oct, 21:26'
    }
  ],

  /* Pregunta de la IA (§5.4): la oferta pide algo que no está en el CV. */
  question: {
    text: 'La oferta pide Kubernetes y no aparece en tu CV. ¿Lo usaste en algún proyecto o materia?',
    placeholder: 'Si no, dejalo vacío: no va a haber sugerencia sobre esto',
    section: 'Skills'
  },

  /* Ofertas (§5.2). Una oferta guardada no es una postulación. */
  offers: [
    { id: 'o1', company: 'Nubix Pagos', role: 'Desarrolladora backend junior', published: '24 oct 2026', pasted: '27 oct', place: 'Buenos Aires, híbrido', analyzed: true },
    { id: 'o2', company: 'Pampa Cloud', role: 'Pasantía backend', published: '28 oct 2026', pasted: '30 oct', place: 'CABA, presencial', analyzed: true },
    { id: 'o3', company: 'Tandil Data', role: 'Trainee de datos', published: '19 oct 2026', pasted: '20 oct', place: 'Remoto, Argentina', analyzed: true },
    { id: 'o4', company: 'Ruta Logística', role: 'Desarrollador/a SSr. Node', published: '13 oct 2026', pasted: '15 oct', place: 'Rosario, híbrido', analyzed: false },
    { id: 'o5', company: 'Kiosco Digital', role: 'Desarrolladora junior', published: '6 oct 2026', pasted: '8 oct', place: 'Buenos Aires', analyzed: true },
    { id: 'o6', company: 'Nubix Pagos', role: 'Pasantía de datos', published: '2 oct 2026', pasted: '3 oct', place: 'Buenos Aires, híbrido', analyzed: false },
    { id: 'o7', company: 'Almendra Software', role: 'Desarrolladora junior', published: '22 sep 2026', pasted: '23 sep', place: 'Buenos Aires', analyzed: true },
    { id: 'o8', company: 'Tandil Data', role: 'Desarrolladora backend junior (Python)', published: '15 sep 2026', pasted: '16 sep', place: 'Remoto', analyzed: true },
    { id: 'o9', company: 'Ruta Logística', role: 'Pasantía backend', published: '8 sep 2026', pasted: '11 sep', place: 'Rosario', analyzed: true }
  ],

  /* Texto pegado de la oferta de Nubix Pagos, con lo que la IA completó arriba. */
  offerText: `Desarrolladora/or backend junior · Nubix Pagos
Buenos Aires (híbrido, 3 días por semana en Palermo). Publicado el 24 de octubre de 2026.

Somos una fintech de pagos para comercios de barrio. Buscamos una persona junior para el equipo de facturación, que hoy procesa 1,2 millones de operaciones por mes.

Qué vas a hacer
· Desarrollar y mantener servicios en Node.js con Express y TypeScript.
· Diseñar consultas y migraciones en PostgreSQL.
· Escribir pruebas automatizadas y participar de las revisiones de código.

Requisitos
· Estudiante avanzada/o o graduada/o de Informática, Sistemas o afín.
· Experiencia con Node.js y PostgreSQL (puede ser pasantía o proyectos propios).
· Git y flujo de trabajo con pull requests. Docker para desarrollo local.
· Inglés intermedio para leer documentación.
· Al menos un año de experiencia en fintech.

Deseable
· Kubernetes, AWS, colas de mensajes (RabbitMQ o SQS).

Condiciones
· Full time, relación de dependencia. Residencia en AMBA. Indicá tu pretensión salarial en el formulario.`,

  /* Análisis (§5.3) de «Backend · español» contra la oferta de Nubix Pagos. */
  analysis: {
    offer: 'o1',
    cv: 'Backend · español',
    at: '27 oct, 21:14',
    covered: 7, total: 11,
    parse: [
      { ok: true, text: 'Archivo con capa de texto, 148 KB', ev: 'PDF exportado desde Apply Lane; no es imagen.' },
      { ok: true, text: 'Email y teléfono en el cuerpo, una sola vez', ev: 'En el encabezado del documento, no en el encabezado del PDF.' },
      { ok: true, text: 'Sin tablas, cuadros de texto ni columnas', ev: 'Template de una columna.' },
      { ok: true, text: 'Títulos de sección estándar', ev: 'Resumen, Experiencia, Educación, Skills, Idiomas.' },
      { ok: true, text: 'Cada empleo con título, empresa y fechas completas', ev: 'Dos puestos, los dos con mes y año de inicio y fin.' },
      { ok: false, text: 'Sección de referencias', ev: 'El CV termina con «Referencias a pedido». Sacala: ningún ATS consultado la usa y ocupa una línea.' }
    ],
    keywords: {
      required: [
        { term: 'Node.js', ok: true, lines: 2 }, { term: 'PostgreSQL', ok: true, lines: 1 }, { term: 'Express', ok: true, lines: 1 },
        { term: 'Git', ok: true, lines: 1 }, { term: 'Docker', ok: true, lines: 1 }, { term: 'TypeScript', ok: true, lines: 1 }, { term: 'fintech', ok: false, lines: 0 }
      ],
      preferred: [{ term: 'Kubernetes', ok: false, lines: 0 }, { term: 'AWS', ok: false, lines: 0 }, { term: 'RabbitMQ', ok: false, lines: 0 }, { term: 'SQS', ok: false, lines: 0 }],
      heuristic: 'Si respondés que usaste Kubernetes, escribilo con sigla y forma expandida: «K8s (Kubernetes)». Es una práctica recomendada, sin fuente que la verifique.'
    },
    requirements: [
      { ok: true, text: 'Node.js con Express', kind: 'obligatorio', ev: 'Desarrollé endpoints REST en Node.js y Express para el módulo de facturación.', where: 'Experiencia › Almendra Software › bullet 2', lines: 1 },
      { ok: true, text: 'PostgreSQL', kind: 'obligatorio', ev: 'Trabajé con bases de datos para la plataforma de clientes.', where: 'Experiencia › Almendra Software › bullet 1', lines: 1, weak: 'La evidencia no nombra PostgreSQL; hay una sugerencia para eso.' },
      { ok: true, text: 'Pruebas automatizadas', kind: 'obligatorio', ev: 'Escribí pruebas unitarias con Jest; la cobertura del módulo pasó de 31 % a 78 %.', where: 'Experiencia › Almendra Software › bullet 3', lines: 1 },
      { ok: true, text: 'Git y flujo con pull requests', kind: 'obligatorio', ev: 'Git', where: 'Skills', lines: 1 },
      { ok: true, text: 'Docker para desarrollo local', kind: 'obligatorio', ev: 'Docker', where: 'Skills', lines: 1 },
      { ok: true, text: 'Inglés intermedio', kind: 'obligatorio', ev: 'Inglés B2', where: 'Idiomas', lines: 1 },
      { ok: true, text: 'Estudiante avanzada o graduada de Informática', kind: 'obligatorio', ev: 'Ingeniería Informática, 4.º año, 29 de 42 materias aprobadas', where: 'Educación', lines: 1 },
      { ok: false, text: 'Un año de experiencia en fintech', kind: 'obligatorio', ev: 'Tu experiencia es en una consultora de software y en retail. La palabra fintech no aparece en el CV.', lines: 0 },
      { ok: false, text: 'Kubernetes', kind: 'deseable', ev: 'No aparece en el CV. La IA va a preguntarte antes de sugerir algo.', lines: 0 },
      { ok: false, text: 'AWS', kind: 'deseable', ev: 'No aparece en el CV. La IA va a preguntarte antes de sugerir algo.', lines: 0 },
      { ok: false, text: 'Colas de mensajes (RabbitMQ o SQS)', kind: 'deseable', ev: 'No aparece en el CV. La IA va a preguntarte antes de sugerir algo.', lines: 0 }
    ],
    facts: [
      { label: 'Años de experiencia', value: '1 año y 8 meses', note: 'Computados desde las fechas de los dos puestos.' },
      { label: 'Brechas mayores a seis meses', value: 'Ninguna', note: 'Entre Kiosco Digital y Almendra Software pasó un mes.' },
      { label: 'Idioma del CV', value: 'Español', note: 'Acorde: la oferta es híbrida en Buenos Aires y está en español.' }
    ],
    knockout: [
      { text: 'Residencia en AMBA', detail: 'Híbrido, 3 días por semana en Palermo.' },
      { text: 'Disponibilidad full time', detail: 'Relación de dependencia. Revisá cómo se combina con tu cursada.' },
      { text: 'Pretensión salarial', detail: 'La piden en el formulario. Respondé con un número; no va en el CV.' }
    ],
    heuristics: [
      { text: 'Foto, DNI, fecha de nacimiento y estado civil', ev: 'Tu CV no los tiene. Para empleadores de EE. UU. conviene omitirlos; acá no cambia nada.' },
      { text: 'Una sola columna', ev: 'Tu template ya es de una columna. Si cambiás de template, dejá la barra lateral después del contenido principal.' },
      { text: 'Contexto para empresas locales', ev: '«Almendra Software» y «Kiosco Digital» no dicen qué hacen. Si lo sabés, agregá una frase: «consultora de software», «S.A.».' }
    ],
    errorSample: {
      code: '429 rate_limit_error',
      message: 'Claude respondió 429: superaste el límite de pedidos por minuto de tu clave.',
      raw: '{"type":"error","error":{"type":"rate_limit_error","message":"This request would exceed your organization\'s rate limit of 50 requests per minute"}}'
    }
  },

  /* Versiones (§5.6) por CV base */
  versions: [
    { id: 'v1', base: 'bk-es', label: 'Backend · Nubix Pagos', company: 'Nubix Pagos', role: 'Desarrolladora backend junior', offer: 'o1', created: '27 oct 2026', apps: 1, accepted: 2, modified: 1, rejected: 1 },
    { id: 'v2', base: 'bk-es', label: 'Pasantía · Pampa Cloud', company: 'Pampa Cloud', role: 'Pasantía backend', offer: 'o2', created: '30 oct 2026', apps: 1, accepted: 3, modified: 0, rejected: 2 },
    { id: 'v3', base: 'bk-es', label: 'Backend · Kiosco Digital', company: 'Kiosco Digital', role: 'Desarrolladora junior', offer: 'o5', created: '8 oct 2026', apps: 1, accepted: 4, modified: 1, rejected: 0 },
    { id: 'v4', base: 'bk-es', label: 'Backend · Ruta Logística', company: 'Ruta Logística', role: 'Pasantía backend', offer: 'o9', created: '11 sep 2026', apps: 1, accepted: 2, modified: 2, rejected: 3 },
    { id: 'v5', base: 'bk-es', label: 'Backend · Almendra', company: 'Almendra Software', role: 'Desarrolladora junior', offer: 'o7', created: '24 sep 2026', apps: 1, accepted: 5, modified: 0, rejected: 1 },
    { id: 'v6', base: 'bk-en', label: 'Backend · Tandil Python', company: 'Tandil Data', role: 'Desarrolladora backend junior (Python)', offer: 'o8', created: '17 sep 2026', apps: 1, accepted: 3, modified: 1, rejected: 2 },
    { id: 'v7', base: 'dt-es', label: 'Datos · Tandil Data', company: 'Tandil Data', role: 'Trainee de datos', offer: 'o3', created: '21 oct 2026', apps: 1, accepted: 4, modified: 2, rejected: 1 }
  ],

  /* Los siete estados de postulación, en orden del tablero */
  statuses: [
    { id: 'applied', label: 'Aplicado' },
    { id: 'review', label: 'En revisión' },
    { id: 'interview', label: 'Entrevista' },
    { id: 'offer', label: 'Oferta recibida' },
    { id: 'rejected', label: 'Rechazado' },
    { id: 'silent', label: 'Sin respuesta' },
    { id: 'withdrawn', label: 'Retirada' }
  ],

  /* Postulaciones (§5.7). «days» es días desde la postulación al 2 nov 2026; «tta» es el tiempo hasta postular. */
  applications: [
    { id: 'a1', company: 'Nubix Pagos', role: 'Desarrolladora backend junior', version: 'v1', status: 'interview', applied: '27 oct 2026', published: '24 oct 2026', days: 6, tta: 3, sent: 'Backend · Nubix Pagos · enviado el 27 oct, 22:03 · 148 KB',
      updates: [
        { d: '31', m: 'oct', text: 'Invitación a entrevista técnica el 5 nov a las 15:00, por videollamada', status: 'interview' },
        { d: '29', m: 'oct', text: 'Confirmaron recepción del CV por email', status: 'review' },
        { d: '27', m: 'oct', text: 'Postulación registrada con la versión «Backend · Nubix Pagos»', status: 'applied' }
      ] },
    { id: 'a2', company: 'Pampa Cloud', role: 'Pasantía backend', version: 'v2', status: 'applied', applied: '30 oct 2026', published: '28 oct 2026', days: 3, tta: 2, sent: 'Pasantía · Pampa Cloud · enviado el 30 oct, 19:47',
      updates: [{ d: '30', m: 'oct', text: 'Postulación registrada con la versión «Pasantía · Pampa Cloud»', status: 'applied' }] },
    { id: 'a3', company: 'Tandil Data', role: 'Trainee de datos', version: 'v7', status: 'review', applied: '21 oct 2026', published: '19 oct 2026', days: 12, tta: 2, sent: 'Datos · Tandil Data · enviado el 21 oct, 10:12',
      updates: [{ d: '23', m: 'oct', text: 'Respondieron que están revisando perfiles hasta el 7 nov', status: 'review' }, { d: '21', m: 'oct', text: 'Postulación registrada con la versión «Datos · Tandil Data»', status: 'applied' }] },
    { id: 'a4', company: 'Kiosco Digital', role: 'Desarrolladora junior', version: 'v3', status: 'rejected', applied: '9 oct 2026', published: '6 oct 2026', days: 24, tta: 3, sent: 'Backend · Kiosco Digital · enviado el 9 oct, 08:30',
      updates: [{ d: '17', m: 'oct', text: 'Rechazo por email: buscaban dos años de experiencia', status: 'rejected' }, { d: '9', m: 'oct', text: 'Postulación registrada con la versión «Backend · Kiosco Digital»', status: 'applied' }] },
    { id: 'a5', company: 'Ruta Logística', role: 'Pasantía backend', version: 'v4', status: 'silent', applied: '12 sep 2026', published: '8 sep 2026', days: 51, tta: 4, sent: 'Backend · Ruta Logística · enviado el 12 sep, 17:55',
      updates: [{ d: '12', m: 'sep', text: 'Postulación registrada con la versión «Backend · Ruta Logística»', status: 'applied' }] },
    { id: 'a6', company: 'Almendra Software', role: 'Desarrolladora junior', version: 'v5', status: 'offer', applied: '25 sep 2026', published: '22 sep 2026', days: 38, tta: 3, sent: 'Backend · Almendra · enviado el 25 sep, 12:40',
      updates: [{ d: '30', m: 'oct', text: 'Oferta: pase a junior en el equipo actual, 30 horas semanales. Respuesta hasta el 10 nov', status: 'offer' }, { d: '14', m: 'oct', text: 'Entrevista con la líder técnica', status: 'interview' }, { d: '25', m: 'sep', text: 'Postulación registrada con la versión «Backend · Almendra»', status: 'applied' }] },
    { id: 'a7', company: 'Tandil Data', role: 'Desarrolladora backend junior (Python)', version: 'v6', status: 'withdrawn', applied: '18 sep 2026', published: '15 sep 2026', days: 45, tta: 3, sent: 'Backend · Tandil Python · enviado el 18 sep, 21:08',
      updates: [{ d: '23', m: 'sep', text: 'Retirada: pedían disponibilidad full time y no la tengo este cuatrimestre', status: 'withdrawn' }, { d: '18', m: 'sep', text: 'Postulación registrada con la versión «Backend · Tandil Python»', status: 'applied' }] }
  ],

  /* Métricas (§5.10), registradas localmente */
  metrics: {
    timeToExport: { median: 14, unit: 'min', series: [{ label: 'Ruta', v: 23 }, { label: 'Tandil Py', v: 17 }, { label: 'Almendra', v: 12 }, { label: 'Kiosco', v: 15 }, { label: 'Tandil', v: 9 }, { label: 'Nubix', v: 11 }, { label: 'Pampa', v: 14 }] },
    suggestions: { accepted: 23, modified: 7, rejected: 10, perAnalysis: [
      { label: 'Ruta', a: 2, m: 2, r: 3 }, { label: 'Tandil Py', a: 3, m: 1, r: 2 }, { label: 'Almendra', a: 5, m: 0, r: 1 }, { label: 'Kiosco', a: 4, m: 1, r: 0 },
      { label: 'Tandil', a: 4, m: 2, r: 1 }, { label: 'Nubix', a: 2, m: 1, r: 1 }, { label: 'Pampa', a: 3, m: 0, r: 2 }
    ] },
    perWeek: [{ w: '8 sep', v: 1 }, { w: '15 sep', v: 1 }, { w: '22 sep', v: 1 }, { w: '29 sep', v: 0 }, { w: '6 oct', v: 1 }, { w: '13 oct', v: 0 }, { w: '20 oct', v: 1 }, { w: '27 oct', v: 2 }],
    byVersion: [
      { label: 'Backend · Nubix Pagos', interview: 1, rejected: 0, silent: 0 },
      { label: 'Backend · Almendra', interview: 1, rejected: 0, silent: 0 },
      { label: 'Backend · Kiosco Digital', interview: 0, rejected: 1, silent: 0 },
      { label: 'Backend · Ruta Logística', interview: 0, rejected: 0, silent: 1 },
      { label: 'Datos · Tandil Data', interview: 0, rejected: 0, silent: 0 }
    ],
    tta: [{ days: 3, outcome: 'interview', label: 'Nubix Pagos' }, { days: 3, outcome: 'interview', label: 'Almendra' }, { days: 3, outcome: 'rejected', label: 'Kiosco' }, { days: 4, outcome: 'silent', label: 'Ruta' }, { days: 2, outcome: 'review', label: 'Tandil' }, { days: 2, outcome: 'applied', label: 'Pampa' }, { days: 3, outcome: 'withdrawn', label: 'Tandil Py' }]
  },

  /* Cuenta (§5.8, §5.9) */
  account: {
    backup: { last: '30 oct, 23:41', size: '2,3 MB', path: '~/Apply Lane/respaldos/2026-10-30.json' },
    storage: '~/Apply Lane/datos',
    providers: [
      { id: 'claude', name: 'Claude', note: 'API de Anthropic. Necesita clave.', models: ['Claude Sonnet 4.5', 'Claude Opus 4.1', 'Claude Haiku 4.5'] },
      { id: 'openai', name: 'OpenAI', note: 'API de OpenAI. Necesita clave.', models: ['GPT-5', 'GPT-5 mini'] },
      { id: 'ollama', name: 'Ollama', note: 'Modelos locales. Sin clave; indicá la URL.', models: ['llama3.1:8b', 'qwen2.5:14b'] }
    ],
    keyError: 'La clave no es válida. Revisá que esté completa y volvé a probar la conexión.',
    lastTest: 'Última prueba: hoy a las 10:02 · falló con 401 authentication_error',
    privacy: [
      'Los datos no salen de esta máquina salvo hacia el LLM que configuraste.',
      'Sin telemetría ni analytics externos.',
      'Tus CVs nunca se usan para mejorar sugerencias de otra persona.'
    ]
  },

  /* Texto extraído por la IA al importar un PDF (§5.1) */
  importText: `CAMILA FERREYRA
camila.ferreyra@ejemplo.com | +54 9 11 5523 8841 | Buenos Aires
github.com/camiferreyra

RESUMEN
Estudiante de Ingeniería Informática con experiencia en desarrollo web.

EXPERIENCIA
Almendra Software — Pasante de desarrollo backend
mar 2025 – actualidad
- Trabajé con bases de datos para la plataforma de clientes.
- Desarrollé endpoints REST en Node.js y Express para el módulo de facturación.
- Escribí pruebas unitarias con Jest; la cobertura del módulo pasó de 31% a 78%.

Kiosco Digital — Ayudante de desarrollo (medio tiempo)
2024 – feb 2025
- Mantuve el catálogo de productos en Python y Django.
- Automaticé la carga de precios desde planillas con scripts en Python.

EDUCACIÓN
UTN Buenos Aires — Ingeniería Informática (4.º año) — 2022 – actualidad

SKILLS
JavaScript · TypeScript · Node.js · Express · Python · Django · PostgreSQL · Git · Docker · Jest

IDIOMAS
Español (nativo) · Inglés (B2)

Referencias a pedido.`,
  importIssues: [
    { field: 'Kiosco Digital › fecha de inicio', text: 'El PDF dice «2024» sin mes. Completalo para que los años de experiencia se computen bien.' },
    { field: 'Referencias', text: 'Se extrajo «Referencias a pedido». No tiene sección en la estructura; se descarta al guardar.' }
  ]
};
