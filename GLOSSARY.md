# Apply Lane

Vocabulario del producto según la [visión inicial](docs/product/vision.md). Los términos marcados «a confirmar» dependen de una [pregunta abierta](docs/product/preguntas-abiertas.md); la definición refleja lo que dice la visión, no una decisión tomada. Nombres de entidades en inglés entre paréntesis: son los que van en el código.

## Language

**Usuario (User)**:
Persona que busca trabajo y usa la plataforma para sus CVs y postulaciones. En el MVP, un estudiante o graduado de ingeniería informática o carrera afín de Argentina o LATAM que busca una pasantía o un puesto junior o semi-senior.
_Avoid_: «candidato» (reservado para el rol del usuario frente a una empresa en una postulación); «cliente».

**Cuenta (Account)**:
Conjunto de todo lo que pertenece a un usuario: CVs base, versiones, ofertas, postulaciones, configuración del LLM y métricas. Todo dato tiene un dueño desde el día 1, aunque en el MVP haya un solo usuario local; el usuario puede ver todo lo que hay en su cuenta y exportarlo.
_Avoid_: datos sin usuario dueño; «perfil» para nombrar la cuenta.

**CV base (Base CV)**:
CV genérico que el usuario carga como punto de partida. De él derivan las versiones de CV. Un usuario puede tener varios (por idioma o por perfil), sin límite. No hay un CV base principal: para cada oferta el usuario elige de cuál partir.
_Avoid_: «CV original» o «CV maestro»; llamar «CV base» a una versión adaptada.

**Versión de CV (CV Version)**:
CV derivado de un CV base y adaptado a una oferta concreta. Se identifica con etiquetas y se asocia a la empresa y el puesto correspondientes. Una versión se puede reutilizar en nuevas postulaciones y sigue siendo editable; lo que se envió queda en el CV enviado.
_Avoid_: «copia»; usar «versión» para hablar del CV base.

**CV enviado (Submitted CV)**:
Copia inmutable de una versión de CV tal como se envió en una postulación. Pertenece a la postulación y no cambia aunque la versión se siga editando.
_Avoid_: «snapshot»; «copia» a secas.

**Etiqueta (Label)**:
Texto libre con el que el usuario identifica una versión de CV.
_Avoid_: confundirla con las labels del tracker de GitHub.

**Sección (Section)**:
Bloque de contenido de un CV: resumen, experiencia, educación, skills, proyectos, idiomas, certificaciones. Agrupa elementos; las sugerencias apuntan a elementos, no a la sección entera.
_Avoid_: «campo» o «parte» como sinónimos.

**Sección genérica (Custom Section)** _(a confirmar, T06b, #73)_:
Sección que el usuario suma a su CV cuando el contenido no entra en ninguna de las fijas, como voluntariado, publicaciones o premios. Lleva el título que el usuario le pone y agrupa elementos, cada uno con su título, dónde fue, sus fechas y sus bullets. En la interfaz se la llama «sección» a secas, con su título («Agregar sección», «Voluntariado»), y el lugar donde se suman es «Otras secciones»: «genérica» no se le muestra al usuario.
_Avoid_: «sección libre» (no es texto libre, ADR-0001); «sección extra» como sinónimo.

**Estudio (Education)** _(a confirmar, T06, #22)_:
Elemento de la sección educación: una carrera, un curso largo o el secundario, con su institución y sus fechas.
_Avoid_: «título» para nombrar el elemento, que puede estar en curso; «formación».

**Grupo de skills (Skill Group)** _(a confirmar, T06, #22)_:
Skills de un CV que van juntas en un renglón, con un nombre opcional como «Lenguajes» o «Herramientas».
_Avoid_: «categoría»; «sección» para nombrar un grupo.

**Elemento del CV (CV Element)**:
Unidad mínima editable de la estructura de un CV: un bullet de un puesto, el resumen, una skill, el título o las fechas de un puesto. Es a lo que apunta una sugerencia y lo que se reemplaza al aceptarla.
_Avoid_: «ítem»; «línea».

**Template (Template)**:
Diseño visual con el que se renderiza un CV al exportarlo. No contiene contenido propio.
_Avoid_: usar «template» como sinónimo de versión o de CV base.

**Exportación (Export)**:
PDF de un CV base o de una versión de CV que el usuario exportó, guardado junto con el contenido con el que se generó. El CV enviado es una copia de una exportación.
_Avoid_: «descarga»; «PDF» a secas para hablar del registro.

**Editor de contenido (Content Editor)**:
Vista donde el usuario edita las secciones de un CV en formularios y ve el resultado renderizado al instante. Las sugerencias se aceptan, modifican o rechazan ahí, sobre el elemento que tocan.
_Avoid_: «editor visual» a secas; confundirlo con el diseñador de layout.

**Diseñador de layout (Layout Designer)**:
Herramienta para cambiar la disposición y el estilo visual de un template: bloques, columnas, colores, tipografías. Fuera del MVP.
_Avoid_: llamarlo «editor».

**Oferta (Job Posting)**:
Descripción de un puesto en una empresa, ingresada por el usuario o descubierta por una integración, con su fecha de publicación cuando se conoce y, _a confirmar en D02 (#68)_, su lugar (location). Es el insumo del análisis. Se puede guardar sin postular: una oferta guardada no es una postulación.
_Avoid_: «puesto» o «trabajo» a secas para nombrar la entidad; tratar una oferta guardada como postulación.

**Postulación (Application)**:
Acto de aplicar a una oferta con una versión de CV. Nace cuando el usuario decide aplicar y elige la versión; tiene empresa, puesto, fecha, CV enviado, estado e historial de novedades.
_Avoid_: «aplicación» (se confunde con la app); «solicitud» como término principal.

**Estado de postulación (Application Status)**:
Etapa en la que está una postulación. Siete valores fijos: Aplicado, En revisión, Entrevista, Oferta recibida, Rechazado, Sin respuesta, Retirada. Los últimos cuatro son finales. «Pendiente de aplicar» no existe: una oferta sin postular es una oferta guardada.
_Avoid_: inventar estados nuevos en la interfaz sin pasarlos por este glosario.

**Tiempo hasta postular (Time to Apply)**:
Días entre la fecha de publicación de una oferta y la fecha de la postulación. Se registra por postulación para analizar si postular temprano cambia los resultados.
_Avoid_: «antigüedad» a secas.

**Novedad (Update)**:
Respuesta o evento registrado en el historial de una postulación: confirmación de recepción, invitación a entrevista, rechazo. La carga el usuario o, en el futuro, la integración de email.
_Avoid_: «respuesta» para eventos que no vienen de la empresa.

**Análisis (Analysis)**:
Comparación entre un CV y una oferta que produce sugerencias y el análisis ATS.
_Avoid_: «optimización» para nombrar el análisis; la optimización es el resultado de aplicar sugerencias.

**Sugerencia (Suggestion)**:
Cambio propuesto por la IA sobre un elemento concreto del CV a partir de un análisis. Solo reformula, reordena, resume o enfatiza contenido que ya está en el CV base o que el usuario aportó en una pregunta de la IA. El usuario decide sobre cada una: **aceptar** (aplicar el cambio), **modificar** (dar su opinión para que la IA la ajuste) o **rechazar** (mantener el original). Pasa por los estados pendiente, aceptada, modificada o rechazada, y todas se conservan junto con el texto original. La IA nunca aplica un cambio sin esa decisión.
_Avoid_: «recomendación» para hablar de cambios al CV; se reserva para ofertas recomendadas.

**Pregunta de la IA (Clarifying Question)**:
Pregunta que la IA le hace al usuario cuando una oferta pide algo que no está en el CV base. La respuesta del usuario es la única fuente para una sugerencia sobre ese punto; sin respuesta, no hay sugerencia.
_Avoid_: inventar el contenido faltante; «sugerencia» para nombrar la pregunta.

**Análisis ATS (ATS Analysis)**:
Simulación de los criterios de un Applicant Tracking System sobre un CV para una oferta. Su resultado es una lista: cada requisito de la oferta, si el CV lo cubre y con qué evidencia, más los problemas de estructura o formato que afectan la lectura automática. No produce un puntaje.
_Avoid_: prometer el puntaje real de un ATS concreto; «score ATS».

**Hallazgo (Finding)** _(a confirmar, T12, #28)_:
Un problema concreto que el análisis encontró en el CV, como un puesto sin fecha de fin. Dice qué está mal, qué hacer y en qué elemento del CV está.
_Avoid_: «error» o «advertencia»; «chequeo», que es la regla que se evalúa y puede no encontrar nada.

**Requisito (Requirement)**:
Exigencia que una oferta plantea al candidato: una skill, años de experiencia, un título, un idioma, una certificación. Es la unidad que el análisis ATS evalúa contra el CV.
_Avoid_: «keyword» como sinónimo; una palabra clave es cómo un ATS busca un requisito, no el requisito.

**Pregunta eliminatoria (Knockout Question)**:
Pregunta del formulario de postulación (autorización de trabajo, ubicación, salario, años de experiencia) cuya respuesta puede descartar al candidato automáticamente. Es la única vía documentada de rechazo automático en los ATS y no es parte del CV.
_Avoid_: «filtro ATS» para nombrarla; atribuir al CV un rechazo que vino del formulario.

**Palabra clave (Keyword)**:
Término de la oferta que un ATS buscaría en el CV.
_Avoid_: «tag».

**Skill declarada (Declared Skill)**:
Competencia que aparece en el CV base porque el usuario la escribió.

**Skill validada (Validated Skill)**:
Skill declarada que además tiene evidencia en una integración conectada, hoy la actividad y los proyectos de GitHub.
_Avoid_: tratar una skill declarada como validada sin evidencia.

**Integración (Integration)**:
Conexión con un servicio externo del usuario. Previstas en la visión: GitHub (validación de skills), LinkedIn (descubrimiento de ofertas) y Email (seguimiento automático). Ninguna entra en el MVP; el orden posterior es GitHub, email, LinkedIn.

**Perfil de búsqueda (Search Profile)** _(a confirmar, post-MVP, #31)_:
Momento de búsqueda del usuario (pasantía sin experiencia laboral, junior, semi-senior), su rubro, qué busca y su orientación (más técnica o más social). Adapta el análisis y las sugerencias: con «pasantía sin experiencia», la falta de experiencia laboral no se descuenta.
_Avoid_: «perfil» a secas (se confunde con la cuenta); «seniority» como nombre de la entidad.

**Oportunidad (Opportunity)** _(a confirmar)_:
Curso, certificación, hackatón, actividad, beca o programa de pasantías que la plataforma propone para sumar valor al CV, según el perfil de búsqueda y los requisitos no cubiertos. Post-MVP.
_Avoid_: «sugerencia» (reservada para cambios al CV) y «recomendación» (reservada para ofertas).

**Recomendación de oferta (Job Recommendation)**:
Oferta que la plataforma propone al usuario según su perfil de búsqueda y sus CVs, a partir de una integración (en la visión, LinkedIn).
_Avoid_: «sugerencia» para esto.

**Mejora continua (Feedback loop)**:
Uso del historial de postulaciones y sus resultados para mejorar las sugerencias y recomendaciones futuras; por ejemplo, detectar qué versiones de CV obtuvieron mejores respuestas.
_Avoid_: prometerla sin haber definido qué se mide (#25).
