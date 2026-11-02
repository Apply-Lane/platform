# Apply Lane

Vocabulario del producto según la [visión inicial](docs/product/vision.md). Los términos marcados «a confirmar» dependen de una [pregunta abierta](docs/product/preguntas-abiertas.md); la definición refleja lo que dice la visión, no una decisión tomada. Nombres de entidades en inglés entre paréntesis: son los que van en el código.

## Language

**CV base (Base CV)**:
CV genérico que el usuario carga como punto de partida. De él derivan las versiones de CV. A confirmar (#11) si cada usuario tiene uno o varios.
_Avoid_: «CV original» o «CV maestro»; llamar «CV base» a una versión adaptada.

**Versión de CV (CV Version)**:
CV derivado del CV base y adaptado a una oferta concreta. Se identifica con etiquetas y se asocia a la empresa y el puesto correspondientes. Según la visión, una versión puede reutilizarse en nuevas postulaciones. A confirmar (#12) qué pasa al editar una versión ya enviada.
_Avoid_: «copia»; usar «versión» para hablar del CV base.

**Etiqueta (Label)**:
Texto libre con el que el usuario identifica una versión de CV.
_Avoid_: confundirla con las labels del tracker de GitHub.

**Sección (Section)**:
Bloque de contenido de un CV: resumen, experiencia, educación, skills, proyectos. Según la visión, es la unidad sobre la que la IA genera sugerencias; la granularidad final está a confirmar (#16).
_Avoid_: «campo» o «parte» como sinónimos.

**Template (Template)**:
Diseño visual con el que se renderiza un CV al exportarlo. No contiene contenido propio.
_Avoid_: usar «template» como sinónimo de versión o de CV base.

**Oferta (Job Posting)**:
Descripción de un puesto en una empresa, ingresada como texto o enlace, o descubierta mediante la integración con LinkedIn. Es el insumo del análisis. A confirmar (#13) si es una entidad separada de la postulación.
_Avoid_: «puesto» o «trabajo» a secas para nombrar la entidad.

**Postulación (Application)**:
Acto de aplicar a una oferta con una versión de CV. Tiene empresa, puesto, fecha, CV utilizado, estado e historial de novedades. A confirmar (#13) cuándo nace: al guardar la oferta o al decidir aplicar.
_Avoid_: «aplicación» (se confunde con la app); «solicitud» como término principal.

**Estado de postulación (Application Status)**:
Etapa en la que está una postulación. Valores según la visión: Pendiente de aplicar, Aplicado, En revisión, Entrevista, Oferta recibida, Rechazado. A confirmar (#14) si son fijos y qué transiciones valen.
_Avoid_: inventar estados nuevos en la interfaz sin pasarlos por este glosario.

**Novedad (Update)**:
Respuesta o evento registrado en el historial de una postulación: confirmación de recepción, invitación a entrevista, rechazo. La carga el usuario o, en el futuro, la integración de email.
_Avoid_: «respuesta» para eventos que no vienen de la empresa.

**Análisis (Analysis)**:
Comparación entre un CV y una oferta que produce sugerencias y el análisis ATS.
_Avoid_: «optimización» para nombrar el análisis; la optimización es el resultado de aplicar sugerencias.

**Sugerencia (Suggestion)**:
Cambio propuesto por la IA sobre una sección del CV a partir de un análisis. El usuario decide sobre cada una: **aceptar** (aplicar el cambio), **modificar** (dar su opinión para que la IA la ajuste) o **rechazar** (mantener el original). La IA nunca aplica un cambio sin esa decisión.
_Avoid_: «recomendación» para hablar de cambios al CV; se reserva para ofertas recomendadas.

**Análisis ATS (ATS Analysis)**:
Simulación de los criterios de un Applicant Tracking System sobre un CV para una oferta: palabras clave relevantes, skills requeridas, compatibilidad entre experiencia y requisitos, y problemas de estructura o formato. El formato del resultado está a confirmar (#18).
_Avoid_: prometer el puntaje real de un ATS concreto; «score ATS» mientras no se decida si hay un número.

**Palabra clave (Keyword)**:
Término de la oferta que un ATS buscaría en el CV.
_Avoid_: «tag».

**Skill declarada (Declared Skill)**:
Competencia que aparece en el CV base porque el usuario la escribió.

**Skill validada (Validated Skill)**:
Skill declarada que además tiene evidencia en una integración conectada, hoy la actividad y los proyectos de GitHub.
_Avoid_: tratar una skill declarada como validada sin evidencia.

**Integración (Integration)**:
Conexión con un servicio externo del usuario. Previstas en la visión: GitHub (validación de skills), LinkedIn (descubrimiento de ofertas) y Email (seguimiento automático). Ninguna está confirmada para el MVP (#7).

**Recomendación de oferta (Job Recommendation)**:
Oferta que la plataforma propone al usuario según su perfil y sus CVs, a partir de la integración con LinkedIn.
_Avoid_: «sugerencia» para esto.

**Mejora continua (Feedback loop)**:
Uso del historial de postulaciones y sus resultados para mejorar las sugerencias y recomendaciones futuras; por ejemplo, detectar qué versiones de CV obtuvieron mejores respuestas.
_Avoid_: prometerla sin haber definido qué se mide (#25).
