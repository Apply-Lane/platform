# Reactive Resume v6 frente al alcance del MVP de Apply Lane

Fecha de investigación: 2026-11-02. Fuente: el repositorio [reactive-resume/reactive-resume](https://github.com/reactive-resume/reactive-resume) en el commit `319e3d2` (v6.0.10, del 2026-11-02), leído en su código y su documentación de usuario. Se comparó contra [alcance-mvp.md](../product/alcance-mvp.md), [GLOSSARY.md](../../GLOSSARY.md) y los ADRs 0001 a 0003. Lo que no encontré en el código ni en la documentación está marcado como **no encontrado**: puede existir y no lo vi.

Vocabulario según [GLOSSARY.md](../../GLOSSARY.md). Los términos de Reactive Resume van en inglés y en `código`.

## 1. Resumen en 5 líneas

1. Reactive Resume es un generador de CVs gratuito, con licencia MIT, sin plan pago ni límite de CVs. Hace adaptación del CV a una oferta con IA, seguimiento de postulaciones, chequeos de formato y métricas de resultados [1][2].
2. Cierra el loop que `alcance-mvp.md` §1 presenta como diferencial: adapta el CV a una oferta, registra la postulación con lo que se envió, sigue el resultado y compara las respuestas de CVs adaptados contra genéricos [3][4][5].
3. Coincide con nuestros tres ADRs: el CV es una estructura tipada que los templates solo renderizan, la postulación guarda una versión fija del CV enviado, y cada usuario conecta su propio proveedor de LLM [6][7][1].
4. Decidió distinto en el modelo de dominio: una oferta guardada es una postulación en estado `saved`, no hay distinción entre CV base y versión de CV, y el chequeo de formato da un puntaje [8][9][10].
5. Queda sin cubrir lo propio de nuestro alcance: público de desarrolladores de LATAM, detección de preguntas eliminatorias en la oferta, tiempo hasta postular y correr local sin cuenta.

## 2. Dónde coincide con decisiones nuestras

| Decisión nuestra | Reactive Resume | Fuente |
|---|---|---|
| ADR-0001: CV como estructura tipada; los templates solo renderizan | El CV es un JSON con esquema (`ResumeData`) y 18 templates lo renderizan. Diferencia: las descripciones de cada entrada son texto enriquecido (HTML con `<p>` y `<li>`), no bullets tipados. | [11][1] |
| ADR-0002: la postulación guarda un CV enviado inmutable | `application.sentResumeVersionId` apunta a una versión del CV de tipo `sent`, tomada cuando la postulación llega a `applied`. También guarda la versión de la carta enviada. | [7][9] |
| ADR-0003: LLM de cada usuario detrás de una interfaz intercambiable | Cada usuario conecta OpenAI, Anthropic, Gemini, OpenRouter, Ollama u otros proveedores compatibles. | [1] |
| Anti-objetivo 1: la IA no inventa | Los prompts lo prohíben de forma explícita («Never invent employers, titles, dates, numbers, skills or achievements»). Además, cada propuesta marca las afirmaciones que nada respalda (`UnsupportedClaim`). | [12][13] |
| Sugerencias decididas una por una | Cada propuesta (`Proposal`) reemplaza un párrafo o bullet de un campo, nunca se aplica sin aceptarla y tiene estado `pending`, `accepted` o `rejected`. Al adaptar a una oferta, indica qué requisito atiende y qué evidencia cita. | [13] |
| Análisis por requisito, con evidencia y sin puntaje | «Fit» marca cada requisito como Supported, Partly supported o No evidence yet, sin porcentaje («Missing evidence is not missing ability»). El asistente reporta cada requisito como `edited`, `cited`, `missing` o `unassessed`. | [14][13] |
| Sin límite ni cobro por cantidad de CVs | Sin plan pago, sin límite. | [1] |

## 3. Dónde decidió distinto

| Tema | Apply Lane | Reactive Resume | Fuente |
|---|---|---|---|
| Oferta y postulación | Entidades distintas; no existe «Pendiente de aplicar» (ADR-0002). | Una sola entidad `application`; una oferta guardada es una postulación en estado `saved`. Es la opción que el ADR-0002 rechazó. | [8][9] |
| CV base y versión de CV | Dos conceptos: la versión deriva de un CV base y se adapta a una oferta. | Un solo concepto, `resume`. El CV adaptado es una copia ligada a una postulación por `resume.applicationId` («Copy for a job»). «Versión» (`resumeVersion`) significa entrada del historial: `created`, `import`, `auto`, `named`, `before-restore`, `restored`, `ai`, `sent`. | [10][3] |
| Estados de postulación | Siete fijos: Aplicado, En revisión, Entrevista, Oferta recibida, Rechazado, Sin respuesta, Retirada. | Seis categorías: `saved`, `applied`, `screening`, `interview`, `offer`, `closed`. `closed` lleva motivo: `accepted`, `not-selected`, `withdrew`, `accepted-other`, `no-response`. El usuario puede renombrar, colorear y agregar etapas (hasta 40), cada una dentro de una categoría. | [8][15] |
| Puntaje | Ninguno (pregunta #18). | El asistente y Fit no dan número. El chequeo de formato sí: porcentaje de reglas aplicables que pasan. Se guarda el puntaje del CV al enviarlo (`sentCheckScore`). | [16][9][12] |
| Modificar una sugerencia | Cuarto estado, «modificada»: el usuario opina y la IA ajusta. | No hay estado equivalente; la propuesta solo se acepta o se rechaza. | [13] |
| Información que falta en el CV | Pregunta de la IA, por sugerencia; sin respuesta no hay sugerencia. | «Knowledge»: hechos e historias que el usuario guarda una vez y se reutilizan en todas las postulaciones. Desde Fit, «Add evidence» o «Clarify» suma un hecho. El asistente los usa solo si el usuario activa «Use Knowledge». | [17][14] |
| Dónde corre | Local, sin login ni servidor (ADR-0003). | Servidor con PostgreSQL y cuentas (Better Auth). Instalable en una máquina propia con Docker; el sitio público ofrece sesión de invitado. | [18][19] |

## 4. Lo que Reactive Resume tiene y nuestro MVP deja afuera

Cartas de presentación, exportación a DOCX y Markdown, personalización de layout y CSS propio, app mobile, link público del CV, API REST y servidor MCP, importación desde LinkedIn y JSON Resume, búsqueda de ofertas por web, preparación y práctica de entrevistas, contactos, recordatorios y calendario [1]. Casi todo figura en nuestros no objetivos o en el post-MVP.

Para el primer uso, esa amplitud va contra el anti-objetivo 5 (pedir mucha configuración antes de dar valor). Es una observación, no una medición: falta que el equipo lo pruebe.

## 5. Lo que nuestro alcance tiene y no encontré en Reactive Resume

1. **Público y región**: desarrolladores junior y semi-senior de LATAM, CVs en español y en inglés para remoto, y heurísticas para empleadores de EE.UU. (sin foto, DNI, fecha de nacimiento ni estado civil). Reactive Resume apunta a cualquier persona; la interfaz está traducida a es-ES [20].
2. **Detección de preguntas eliminatorias en la oferta**: **no encontrado**. Lo que sí tiene es «Apply», que redacta respuestas a preguntas del formulario que el usuario pega, con su CV y su Knowledge como evidencia [21].
3. **Tiempo hasta postular** desde la fecha de publicación de la oferta: **no encontrado**. Guarda cómo y cuándo se obtuvo el texto de la oferta, y aclara que esa fecha no indica la antigüedad de la oferta [8].
4. **Respuestas por versión concreta de CV**: **no encontrado**. Insights compara postulaciones con CV adaptado contra postulaciones con otro CV, en conjunto [5].
5. **Validación de skills con GitHub** (post-MVP nuestro): **no encontrado**.
6. **Correr local sin cuenta ni base de datos**: no aplica; ver la fila «Dónde corre» de la sección 3.

## 6. Coincidencia de nombres

El código llama `application-lanes` a las etapas del tablero de postulaciones [15]. No es un conflicto de marca, pero «lane» describe en Reactive Resume una columna del tablero, algo distinto del nombre de nuestro producto.

## 7. Qué deja abierto

La [pregunta #29](../product/preguntas-abiertas.md#29-construimos-de-cero-partimos-de-un-fork-de-reactive-resume-o-contribuimos-a-él): construir de cero, partir de un fork o contribuir a Reactive Resume. Condiciona el ADR-0004 (stack) y la redacción del diferencial en `alcance-mvp.md` §1.

## Fuentes

Todas en `github.com/reactive-resume/reactive-resume/blob/319e3d2cff301c1890bda4e168d87f14afa9577d/`.

1. `README.md`: funcionalidades, licencia, proveedores de IA, «no paid tier».
2. `package.json`: `"license": "MIT"`, versión 6.0.10.
3. `docs/guides/tailoring-a-resume-for-a-job.mdx`: «Copy for a job», adaptar con el asistente, «Mark as applied» y «What you sent».
4. `docs/guides/managing-documents.mdx`: «Copy for a job… Makes a copy linked to a job application».
5. `docs/guides/viewing-application-insights.mdx`: «Tailored vs. base resume», tasa de respuesta, mediana hasta la primera respuesta, postulaciones por semana.
6. `packages/schema/src/resume/data.ts`: esquema `ResumeData`.
7. `packages/db/src/schema/applications.ts`: `sentResumeVersionId`, `sentCoverLetterVersionId`, `sentCheckScore`.
8. `packages/schema/src/applications/data.ts`: `APPLICATION_STATUSES`, `applicationClosedReasonSchema`, `postingSourceSchema`.
9. `packages/db/src/schema/applications.ts`: tabla `application`, `status` por defecto `saved`, `matchScore`.
10. `packages/db/src/schema/resume.ts`: `resume.applicationId`, `RESUME_VERSION_KINDS`, tabla `resumeVersion`.
11. `packages/resume/src/proposals.ts`: una propuesta reemplaza «a whole `<p>` or `<li>` block» de un campo de texto enriquecido.
12. `packages/ai/src/prompts/ats-review-system.md`: «Never output a score… A separate deterministic report already carries the only number in this product»; «Never invent facts».
13. `packages/resume/src/proposals.ts`: tipos `Proposal`, `UnsupportedClaim`, `RequirementCoverage`, `ProposalEvidence`.
14. `docs/guides/checking-job-fit.mdx`: etiquetas de Fit, «There is no fit percentage», «Add evidence» y «Clarify».
15. `packages/schema/src/applications/lanes.ts`: `MAX_APPLICATION_LANES = 40`, etapas personalizables por categoría.
16. `packages/resume/src/ats/index.ts` (línea 123): `score: Math.round((passed.length / applicable.length) * 100)`; `packages/resume/src/ats/catalog.ts`: catálogo de reglas.
17. `docs/guides/building-career-knowledge.mdx`: hechos, historias, «Use Knowledge» apagado por defecto.
18. `AGENTS.md`: stack (React 19, Hono, oRPC, Better Auth, Drizzle, PostgreSQL), Docker Compose con PostgreSQL, Redis y almacenamiento S3.
19. `docs/guides/creating-an-account.mdx`: «Try it without an account» y «Continue as guest».
20. `apps/web/locales/es-ES.po`: traducción al español de España.
21. `docs/guides/writing-application-answers.mdx`: «Apply», preguntas del formulario, «Draft», «Check before accepting».
