# S1: cómo se guarda el CV (documento JSON o tablas por sección)

Fecha de investigación: 2026-11-05. **Revisión: 2026-11-22**, con el prototipo medido de las dos opciones (§14), el esquema en `back/src/cv` y el [ADR-0005](../adr/0005-cv-como-documento.md) como propuesta. Spike [S1, issue #7](https://github.com/Apply-Lane/platform/issues/7). Se comparó contra el [ADR-0001](../adr/0001-cv-estructurado.md) (CV como estructura tipada), el [ADR-0002](../adr/0002-oferta-postulacion-cv-enviado.md) (CV enviado inmutable), el [ADR-0004](../adr/0004-stack.md) (Nest, Prisma, PostgreSQL; esquema del CV definido una vez y compartido), la [etapa 1](../product/features/etapa-1-cv-base-editor-pdf.md) y la [etapa 3](../product/features/etapa-3-versiones-postulaciones-metricas.md). Fuentes primarias: documentación de Prisma (v7 y v8 RC), PostgreSQL 18, Zod 4, el esquema de JSON Resume y el código de Reactive Resume. Los datos de versiones de paquetes cambian rápido: valen al 2026-11-05.

Vocabulario según [GLOSSARY.md](../../GLOSSARY.md). Identificadores en inglés y en `código`.

**Qué hay desde la revisión del 2026-11-22.** Los criterios de aceptación del issue:

- **Esquema del CV:** en `back/src/cv/cv-content.dto.ts`, publicado en `back/openapi.json`. En lugar de un paquete compartido, como pide la actualización del ADR-0004.
- **Dos CVs de ejemplo:** sintéticos, en español y en inglés, que validan (`back/test/fixtures/cv/`).
- **Prototipo de las dos opciones:** con la comparación medida (§14).
- **ADR-0005:** responde las nueve preguntas del issue. Queda como propuesta hasta que lo acepte el equipo, y la recomendación del §10 se mantiene como hipótesis hasta entonces.

## 1. Resumen en 5 líneas

1. Las cinco métricas de la etapa 3 no leen el contenido del CV: se calculan con postulaciones, estados, sugerencias, exportaciones y fechas de oferta, que son tablas relacionales en cualquiera de las dos opciones. Ese argumento a favor de las tablas no aplica al MVP.
2. El editor, el deshacer, la vista previa, el template, el LLM (ADR-0004) y el export de la etapa 4 trabajan con el CV como un objeto entero. Con tablas hay que armar y desarmar ese objeto en cada lectura y escritura. Además, el esquema queda definido dos veces: en Prisma y en Zod.
3. La identidad de cada elemento se resuelve igual en las dos opciones: un id propio por ítem y por bullet, más el nombre del campo para elementos como «título» o «fechas». En el documento JSON esos ids sobreviven intactos a la copia base → versión → CV enviado. Con tablas, cada copia genera claves nuevas y hay que guardar de qué fila salió cada una.
4. El ADR-0002 favorece al documento. El CV enviado se guarda como una copia de bytes que nadie reescribe, y las migraciones de esquema se aplican al leerlo, en memoria. Con tablas, un `ALTER TABLE` o un backfill también modifica las filas de los CVs enviados.
5. Prisma 7.10 (estable) tipa un `Json` como `JsonValue` y no lo valida. El tipo de compilación lo da `prisma-json-types-generator`; la validación en tiempo de ejecución la da Zod en el repositorio de Nest. Prisma 8 (RC) agrega *value objects* tipados sobre `jsonb`, pero no es estable.

## 2. Las dos opciones, modeladas

### Opción A: documento JSON (`jsonb`) validado por un esquema Zod compartido

Una fila por CV con el contenido en una columna `jsonb`. Todo lo que rodea al CV (cuenta, oferta, postulación, sugerencias, eventos) va en tablas relacionales.

```prisma
// Boceto, no es código del repo.
model Cv {
  id            String   @id @default(uuid(7)) @db.Uuid
  accountId     String   @db.Uuid
  kind          CvKind                     // BASE | VERSION
  baseCvId      String?  @db.Uuid          // versión → CV base de origen
  jobPostingId  String?  @db.Uuid          // versión → oferta
  name          String
  language      CvLanguage                 // es | en: metadato, no contenido
  schemaVersion Int                        // copia de content.schemaVersion, para consultar sin abrir el JSON
  /// [CvContent]
  content       Json                       // jsonb en PostgreSQL
  revision      Int      @default(0)       // concurrencia optimista al guardar
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
  labels        CvLabel[]
}

model SubmittedCv {
  id            String   @id @default(uuid(7)) @db.Uuid
  applicationId String   @unique @db.Uuid  // pertenece a la postulación (ADR-0002)
  sourceCvId    String   @db.Uuid          // la versión de la que salió
  schemaVersion Int
  /// [CvContent]
  content       Json
  contentSha256 String                     // huella para verificar que no cambió
  createdAt     DateTime @default(now())   // sin updatedAt: no se edita
}
```

`Json` se guarda como `jsonb` en PostgreSQL por defecto [3]. PostgreSQL recomienda `jsonb` salvo necesidades muy específicas [14]. Que CV base y versión compartan la tabla `Cv` con un `kind`, o vayan en dos tablas, es un detalle a decidir. El contenido es el mismo. Reactive Resume usa esta forma: `resume.data` y cada `resume_version.data` (snapshots completos, incluido el CV enviado) son `jsonb` tipados con su `ResumeData` [23].

### Opción B: tablas por sección con Prisma

Una tabla por sección y otra por cada lista anidada. Cada fila lleva `cvId` (o el id de su padre) y `position` para el orden.

```prisma
// Boceto parcial, no es código del repo.
model Cv            { id String @id; kind CvKind; /* ...metadatos... */ contact CvContact?; summary CvSummary?; experiences Experience[]; educations Education[]; skillGroups SkillGroup[]; projects Project[]; languages LanguageItem[]; certifications Certification[]; customSections CustomSection[]; links ContactLink[] }
model CvContact     { id String @id; cvId String @unique; fullName String; headline String?; email String?; phone String?; location String?; photoAssetId String? }
model ContactLink   { id String @id; cvId String; position Int; label String; url String }
model CvSummary     { id String @id; cvId String @unique; text String }
model Experience    { id String @id; cvId String; position Int; company String; role String; location String?; startDate String?; endDate String?; current Boolean; bullets ExperienceBullet[] }
model ExperienceBullet { id String @id; experienceId String; position Int; text String; sourceId String? }
// + Education, EducationBullet, SkillGroup, Skill, Project, ProjectBullet,
//   LanguageItem, Certification, CustomSection, CustomSectionItem, CustomSectionBullet
```

Un CV completo con las secciones del ADR-0001 y una sección genérica suma unos **16 modelos**: `Cv` más 15 de contenido. Prisma 7 no ofrece tipos compuestos embebidos en PostgreSQL: «Composite types are only available with MongoDB» [4].

**Dónde va el CV enviado en B.** Hay dos caminos y ninguno es gratis. (a) Las mismas tablas, con `Cv.kind = SUBMITTED`: la inmutabilidad depende de que ninguna de las 16 tablas acepte cambios en filas de un CV enviado. (b) Un `jsonb` aparte para el CV enviado: es la opción A metida dentro de la B, con el esquema mantenido dos veces.

## 3. Identidad estable de cada elemento

El glosario define al **elemento del CV** como la unidad mínima editable: un bullet, el resumen, una skill, el título o las fechas de un puesto. Unos elementos son filas o ítems de una lista (un bullet, una skill). Otros son campos de un ítem (el título o las fechas de un puesto). Por eso la referencia que guarda una sugerencia tiene dos partes:

```ts
// Boceto. El elemento es un ítem con id, o un campo de ese ítem.
type ElementRef = { itemId: string; field?: "text" | "role" | "company" | "dates" | "name" | "degree" /* … */ };
```

| | Opción A (documento) | Opción B (tablas) |
|---|---|---|
| De dónde sale el id | Cada ítem y cada bullet llevan `id`. Lo genera el editor al crear el elemento: `crypto.randomUUID()` da un UUID v4, está en todos los navegadores desde 2022 y en Node, y no suma dependencias [25]. Zod valida el formato con `z.uuid()` [20]. | La clave primaria de cada fila. Prisma ofrece `@default(uuid(7))` o `cuid(2)` [3]; PostgreSQL 18 trae `uuidv7()` [17]. Si el editor crea elementos antes de guardar, igual necesita generar el id en el cliente. |
| Reordenar | Cambia la posición en el array, no el id. | Cambia `position`, no el id. |
| Unicidad | Única dentro del documento. La sugerencia guarda `(cvId, itemId, field)`. Un refine de Zod puede rechazar ids repetidos. | Global, por clave primaria. |
| Copia base → versión → enviado | La copia mantiene los ids. Así el historial puede comparar «este bullet en el base» con «este bullet en la versión» sin una tabla de correspondencias. | La copia crea filas con ids nuevos. Para trazar el origen hace falta una columna `sourceId` en cada tabla. |
| Elemento borrado | No hay clave foránea. La sugerencia que apunta a un id inexistente queda «elemento ya no existe», y la app tiene que manejar ese caso. | La clave foránea lo resuelve (`onDelete: SetNull` o `Cascade`). Es la ventaja real de B en este punto. |

Referencias externas. JSON Resume no define ids por ítem [21]. Reactive Resume pone un `id` («Usually generated as a UUID») en cada ítem, en cada rol y en cada sección personalizada [22], pero las descripciones son HTML: sus propuestas apuntan a un bloque `<p>` o `<li>` dentro de un campo, no a un bullet con id ([nota previa](2026-11-02-reactive-resume.md), fuente 11). Para el ADR-0001, que exige apuntar al tercer bullet de un puesto, conviene que cada bullet sea un objeto con id y no texto enriquecido.

## 4. Copiar una versión y congelar el CV enviado

| Paso | Opción A | Opción B |
|---|---|---|
| Derivar una versión de un CV base | Una inserción: `content` del base copiado tal cual en una fila nueva con `kind = VERSION` y `baseCvId`. | Copia en profundidad de unas 15 tablas dentro de una transacción. Prisma no anida más de un nivel en `createMany`: «it is not possible to nest an additional `create` or `createMany`» [5]. Quedan dos caminos: una inserción por nivel en `$transaction` o SQL `INSERT … SELECT` por tabla (TypedSQL [6] o SQL crudo). |
| Congelar el CV enviado | Una inserción en `SubmittedCv` con `content`, `schemaVersion` y un hash. La app no expone ninguna ruta que lo actualice. Como defensa extra, un trigger `BEFORE UPDATE` que lance un error [18]. | Si comparte tablas, un trigger por tabla que rechace cambios en filas cuyo `Cv.kind` sea `SUBMITTED`: 16 triggers, o una función con la consulta al padre. Si se guarda como `jsonb`, ver la opción A. |
| Editar la versión después | No toca el CV enviado: son filas distintas. | Tampoco: son filas distintas. |
| Volumen | Un documento por copia. Estimación, no medición: un CV de 1 o 2 páginas ronda los 5 a 30 KB de JSON. Hay que medirlo con los CVs reales del equipo en el spike. | Decenas de filas por copia, en unas 15 tablas. |

PostgreSQL advierte que actualizar un documento bloquea la fila entera y recomienda documentos de tamaño manejable que representen un «atomic datum» [14]. Un CV de un usuario local, editado por una sola persona, encaja en esa descripción. El problema de contención no aparece en el MVP.

## 5. Migrar CVs guardados cuando cambia el esquema

### Opción A: versión de esquema en el documento

- El documento lleva `schemaVersion`. El paquete del esquema exporta una cadena de funciones puras `v1 → v2 → v3`, una por cambio, cada una con sus tests y con los CVs de ejemplo del equipo como fixtures.
- **Migración perezosa (al leer).** El repositorio de Nest lee el documento, aplica la cadena hasta la versión actual y valida con Zod. Si el CV es editable (base o versión), lo guarda migrado en la próxima escritura. Reactive Resume hace esto en `parseResumeData`: `upgradeResumeDates` es una «Read-time upgrade for resumes saved before structured dates» que completa campos nuevos a partir de los viejos al leer [22][24]. Además usa `.catch(...)` en el esquema Zod para que un campo inválido o faltante tome un valor por defecto en vez de fallar [22].
- **Migración en lote.** Un script que recorre `Cv`, aplica la cadena y escribe. Prisma 7 lo deja a un script propio. Prisma 8 (RC) agrega `this.dataTransform(...)` dentro de `migration.ts`: corre en la misma transacción que el DDL [10][12]. Conviene para cambios que alguna consulta necesite ver ya aplicados.
- **El CV enviado no se reescribe.** Se guarda con su `schemaVersion` original y se migra en memoria cada vez que se lee para mostrarlo o exportarlo. Así lo almacenado sigue siendo exactamente lo que se envió (ADR-0002), y la cadena de migraciones no puede alterarlo por un error. El costo: las funciones de migración viejas no se pueden borrar mientras existan CVs enviados en esa versión.
- Cambios que solo agregan un campo opcional no necesitan subir la versión.

### Opción B: migraciones de Prisma

- Cada cambio es una migración SQL (`prisma migrate dev`). Renombrar o partir un campo exige editar la migración generada y sumar el paso de datos. En Prisma 8 eso pasa por `migration.ts`: el SQL generado ya no se edita a mano [12].
- La migración se aplica a **todas** las filas, incluidas las de los CVs enviados. Para un cambio sin pérdida (renombrar una columna) no importa. Para un cambio con pérdida o con transformación (fusionar campos, cambiar fechas de texto a estructura), sí modifica lo que se envió.
- La ventaja: la base garantiza que todas las filas tengan la forma actual, y no queda código de migración vivo en la aplicación.

### Variante: *value objects* de Prisma 8 (RC)

Prisma 8 resuelve el issue #3219 («Define type of content of Json field») con *value objects*. Un bloque `type` se guarda en una sola columna `jsonb` y se lee con su forma exacta en TypeScript [9][10]. Admite listas y anidamiento. En tablas con política de control administrada, Postgres agrega un `CHECK` que «accepts only a JSON object with every required field, each of its JSON type, and no other key». Cambiar un *value object* genera una migración que reemplaza ese `CHECK` y falla si alguna fila no encaja [9]. Es atractiva a futuro, pero hoy tiene cuatro problemas:

- Es RC: el blog del 2026-10-12 espera la versión estable «later this year», sin fecha [10].
- El `CHECK` solo valida forma y tipos JSON. Formatos, refinements e ids únicos siguen necesitando Zod; las extensiones de validación (`arktype-json` oficial, `zod-json` de la comunidad) son solo para Prisma 8 [13].
- Fuerza que todos los documentos tengan la forma actual, lo que choca con no reescribir el CV enviado.
- El esquema pasaría a vivir en el contrato de Prisma, no en un paquete Zod compartido con el frontend y el LLM.

Ojo: al 2026-11-05, `npm` publica `prisma@8.0.0-rc.30` bajo el tag `latest` y `7.10.1` bajo `prev` [11]. Quien arme el esqueleto con `npm install prisma` sin versión se lleva un RC.

## 6. Cómo tipa Prisma un `Json` y cómo validar

- **Tipo por defecto.** En Prisma 7 un `Json` se tipa como `JsonValue`, la unión que puede devolver `JSON.parse()`. El shape no se valida: los campos `Json` «are untyped by default» [1].
- **Limitaciones.** No se puede elegir qué claves del JSON devolver, ni filtrar por la presencia de una clave, ni ordenar por una propiedad del JSON. En PostgreSQL tampoco se puede filtrar por valores de objetos dentro de arrays [1]. La documentación muestra la actualización de un JSON anidado como leer el objeto entero, cambiarlo en memoria y escribirlo completo [1]. No hay actualización parcial desde Prisma Client.
- **Tipo en compilación: `prisma-json-types-generator`.** Es la opción que la propia documentación de Prisma recomienda [1]. Un comentario `/// [CvContent]` sobre el campo y un namespace global `PrismaJson` reemplazan `JsonValue` por el tipo propio. La versión 6.x soporta Prisma 7.10 o posterior [2]; la última publicada es 6.0.0 [11]. Solo verifica en compilación («only checks types at compile time»). Sugiere derivar el tipo del namespace de un esquema Zod para tener una sola definición. Los filtros (`JsonFilter`) quedan sin tipar [2].
- **Validación en ejecución: Zod en el repositorio de Nest.** Todas las lecturas y escrituras del contenido pasan por un único repositorio (ADR-0004: el dominio vive en Nest):
  - Al **escribir**: `CvContent.parse(input)` con `z.strictObject`, que rechaza claves desconocidas [20]. Un error de forma nunca llega a la base.
  - Al **leer**: `upgrade(raw)` y después `CvContent.parse(...)`. Si un documento no valida, el error es explícito; no aparece un `undefined` en el template.
  - Las extensiones de Prisma Client podrían centralizarlo, con `query` para interceptar operaciones y `result` para campos calculados. Pero `result` solo admite campos calculados desde campos escalares y la documentación no aclara si un `Json` cuenta como tal [7][8]. Un repositorio explícito es más simple y más fácil de testear.
- **El mismo esquema para el LLM.** Zod 4 (`zod@4.6.7` al 2026-11-05 [26]) exporta JSON Schema con `z.toJSONSchema()`, por defecto draft 2020-12. Las transformaciones y las fechas no son representables, así que el esquema debe usar strings para las fechas [19]. Eso permite pedirle al LLM salidas que validen contra el mismo esquema, como pide el ADR-0004.
- **En la opción B** Prisma tipa todo, pero el editor, la API y el LLM igual necesitan el CV como objeto. Hace falta un esquema Zod (o tipos TS) del objeto completo y un mapeo objeto ↔ filas en las dos direcciones. Es la duplicación que el ADR-0004 quiere evitar («definido una vez»).

## 7. Consultas que necesitan las métricas de la etapa 3

Ninguna de las cinco métricas de §5.10 lee el contenido del CV:

| Métrica | Datos que usa | ¿Toca el contenido del CV? |
|---|---|---|
| 1. Oferta cargada → primera exportación | `JobPosting.createdAt`, eventos de exportación (`CvExport`), `Cv.jobPostingId` | No |
| 2. Sugerencias aceptadas, modificadas, rechazadas | `Suggestion.status`, `analysisId` | No |
| 3. Postulaciones por semana | `Application.appliedAt` | No |
| 4. Respuestas por versión de CV | `Application.cvVersionId` (o `SubmittedCv.sourceCvId`), historial de estados | No |
| 5. Tiempo hasta postular y respuestas | `JobPosting.publishedAt`, `Application.appliedAt`, historial de estados | No |

Por eso la métrica 4, por ejemplo, es la misma consulta en las dos opciones:

```sql
-- Boceto. «Llegó a Entrevista» = alguna vez estuvo en ese estado (propuesta aceptada 2026-11-04).
SELECT a.cv_version_id,
       count(*)                                                   AS postulaciones,
       count(*) FILTER (WHERE EXISTS (SELECT 1 FROM application_status_change c
                                      WHERE c.application_id = a.id AND c.status = 'INTERVIEW')) AS entrevistas,
       count(*) FILTER (WHERE a.status = 'REJECTED')               AS rechazos,
       count(*) FILTER (WHERE a.status = 'NO_RESPONSE')            AS sin_respuesta
FROM application a
GROUP BY a.cv_version_id;
```

**Consultas sobre el contenido (post-MVP, mejora continua #25).** Por ejemplo: «¿qué skills aparecen en los CVs enviados que llegaron a entrevista?».

- En **B** es un `JOIN` con `Skill`.
- En **A** se resuelve con funciones JSON de PostgreSQL: `jsonb_path_query` con filtros `? (...)` [15] o `JSON_TABLE` (desde PostgreSQL 17 [16]), que convierte el JSON en filas dentro del `FROM`:

```sql
-- Boceto: skills de cada CV enviado como filas.
SELECT sc.application_id, s.name
FROM submitted_cv sc,
     JSON_TABLE(sc.content, '$.skills.groups[*].skills[*]' COLUMNS (name text PATH '$.name')) AS s;
```

Si hiciera falta indexar, un índice GIN sobre la columna (`jsonb_path_ops` es más chico y soporta `@>`, `@?` y `@@`) o un índice de expresión sobre una ruta concreta [14]. Prisma Client no expone estos operadores para objetos dentro de arrays en PostgreSQL [1]: se escriben con TypedSQL, que genera funciones tipadas desde archivos `.sql` [6]. Con decenas o cientos de CVs por usuario local, un recorrido secuencial alcanza. El índice es una optimización que hoy no se necesita.

## 8. Dónde entra una foto (S4, #10)

S4 todavía no decidió si el CV admite foto. Cualquiera sea la respuesta, el binario no va en el contenido:

- **Binario** en una tabla `Asset` (`bytea`) o en un volumen de archivos, identificado por id y hash. Debe ser inmutable: si el usuario cambia la foto, se crea otro asset. Así el CV enviado que apunta al asset viejo sigue mostrando exactamente la foto que se envió (ADR-0002).
- **Referencia** en el contenido: `contact.photo = { assetId } | null` (A) o `CvContact.photoAssetId` (B). Lo agrega una migración de esquema opcional cuando S4 decida; no hace falta reservarlo hoy.
- **Presentación** (tamaño, forma, borde) en el template, no en el contenido. El ADR-0001 separa contenido de diseño. Reactive Resume guarda `picture` con tamaño, rotación, bordes y sombra dentro de `ResumeData` [22]; para nosotros eso es template. JSON Resume guarda solo una URL (`basics.image`) [21].
- El aviso «omitir foto para empleadores de EE.UU.» de §5.3 se decide al exportar o al analizar contra una oferta. No cambia dónde se guarda la foto.

## 9. Comparación

| Criterio | A: documento `jsonb` + Zod | B: tablas por sección |
|---|---|---|
| Modelos de Prisma para el contenido | 2 (`Cv`, `SubmittedCv`) | Unos 16 |
| Dónde se define el esquema | Una vez, en un paquete Zod compartido (frontend, Nest, LLM, export) | En Prisma y además como objeto (Zod o TS) para editor, API y LLM |
| Leer un CV para el editor o el template | Una fila, validar | `include` de unas 15 relaciones con `orderBy` [5], más armar el objeto |
| Guardar desde el editor | Reemplazar el documento, con `revision` para concurrencia optimista | Diff del objeto contra las filas: insertar, actualizar, borrar y reordenar en unas 15 tablas. Borrar todo y reinsertar rompe los ids. |
| Identidad de elemento | Id en el documento; se conserva al copiar; sin FK | Clave primaria; FK real; ids nuevos al copiar (necesita `sourceId`) |
| Derivar versión | Copiar una columna | Copia profunda de unas 15 tablas [5] |
| CV enviado inmutable | Fila aparte, nunca reescrita, migrada al leer | Trigger en cada tabla, o `jsonb` aparte (A dentro de B) |
| Migrar el esquema | Cadena de funciones en TS, perezosa o en lote; el código de migración vive mientras haya datos viejos | Migraciones de Prisma; la base garantiza la forma; también modifican los CVs enviados |
| Integridad en la base | Solo forma JSON (opcional: `CHECK` mínimo). La garantía está en el repositorio de Nest. | Tipos, `NOT NULL`, FK |
| Métricas del MVP (§5.10) | Igual: no usan el contenido | Igual |
| Consultas sobre el contenido (post-MVP) | `JSON_TABLE` / `jsonb_path_query` con TypedSQL [6][15][16] | `JOIN` con Prisma Client |
| Export y respaldo (etapa 4) | El documento ya es el formato | Serializar el objeto armado |
| Foto | `assetId` en el documento | `photoAssetId` en `CvContact` |
| Riesgo de herramientas | `prisma-json-types-generator` es de la comunidad [2]; prescindible si el repositorio castea tras validar con Zod | Ninguno extra |

## 10. Recomendación (hipótesis para el equipo, no decisión)

**Opción A**: el contenido del CV como documento `jsonb` validado por un esquema Zod en un paquete compartido. El resto del dominio, relacional: cuenta, oferta, postulación, estados, sugerencias, eventos.

> **Nota posterior (2026-11-05).** La [actualización del ADR-0004](../adr/0004-stack.md) sacó los paquetes compartidos: front y back no comparten código y el front recibe los tipos por `back/openapi.json`. La recomendación sigue en pie, con el esquema Zod viviendo en `back/` en lugar de en un paquete; el front lo ve a través de los DTOs y Swagger.

- Cada ítem y cada bullet con `id` UUID generado en el cliente. Las sugerencias apuntan con `(cvId, itemId, field?)`.
- `schemaVersion` en el documento, con migración perezosa al leer y escritura migrada al guardar. Script en lote solo cuando una consulta lo necesite.
- `SubmittedCv` en su propia tabla, sin ruta de actualización, con hash y un trigger que rechace `UPDATE`. Se migra solo en memoria.
- Prisma 7.10.x fijado, con `prisma-json-types-generator@6` o un cast después de validar. Prisma 8 se reevalúa cuando salga estable.

Motivo: el ADR-0001 y el ADR-0004 piden un esquema definido una vez y compartido. El ADR-0002 pide que el CV enviado no cambie nunca. Las métricas del MVP no leen el contenido. Las tablas pagan unos 14 modelos más, la copia profunda y el diff al guardar, sin una consulta del MVP que lo justifique. Lo que se resigna: integridad referencial entre sugerencia y elemento, y la garantía de forma en la base. Las dos quedan a cargo del repositorio y de los tests.

**Qué tendría que mostrar el prototipo para confirmarlo o descartarlo.** El tamaño real de un CV del equipo, el código del guardado en B (el diff) frente a A, y la migración de un cambio con transformación (por ejemplo, fechas de texto a estructura) sobre un CV enviado en las dos opciones.

## 11. Boceto del esquema (propuesta, no código del repo)

```ts
// packages/cv-schema (nombre tentativo). Zod 4.
import { z } from "zod";

export const CV_SCHEMA_VERSION = 1;

const Id = z.uuid();                                   // crypto.randomUUID() en el editor
const PartialDate = z.string().regex(/^\d{4}(-(0[1-9]|1[0-2]))?$/); // YYYY o YYYY-MM, como JSON Resume [21]
const DateRange = z.strictObject({
  start: PartialDate.nullable(),
  end: PartialDate.nullable(),
  current: z.boolean(),                                // «actualidad»
});
const Bullet = z.strictObject({ id: Id, text: z.string() });

const Contact = z.strictObject({
  fullName: z.string(),
  headline: z.string().optional(),
  email: z.string().optional(),
  phone: z.string().optional(),
  location: z.string().optional(),
  links: z.array(z.strictObject({ id: Id, label: z.string(), url: z.string() })),
  // photo: z.strictObject({ assetId: Id }).nullable()  ← solo si S4 (#10) la admite
});

const Experience = z.strictObject({
  id: Id, company: z.string(), role: z.string(), location: z.string().optional(),
  dates: DateRange, bullets: z.array(Bullet),
});
const Education = z.strictObject({
  id: Id, institution: z.string(), degree: z.string(), area: z.string().optional(),
  dates: DateRange, bullets: z.array(Bullet),
});
const SkillGroup = z.strictObject({
  id: Id, name: z.string(),                            // «Lenguajes», «Herramientas»…
  skills: z.array(z.strictObject({ id: Id, name: z.string() })),
});
const Project = z.strictObject({
  id: Id, name: z.string(), url: z.string().optional(), dates: DateRange.optional(),
  technologies: z.array(z.string()), bullets: z.array(Bullet),
});
const LanguageItem = z.strictObject({ id: Id, language: z.string(), level: z.string() });
const Certification = z.strictObject({
  id: Id, name: z.string(), issuer: z.string().optional(),
  date: PartialDate.optional(), url: z.string().optional(),
});
// Sección genérica (voluntariado, publicaciones…): propuesta de la etapa 1.
const CustomSection = z.strictObject({
  id: Id, title: z.string(),
  items: z.array(z.strictObject({
    id: Id, title: z.string(), subtitle: z.string().optional(),
    dates: DateRange.optional(), bullets: z.array(Bullet),
  })),
});

export const CvContent = z.strictObject({
  schemaVersion: z.literal(CV_SCHEMA_VERSION),
  contact: Contact,
  summary: z.strictObject({ id: Id, text: z.string() }).nullable(),
  experience: z.array(Experience),
  education: z.array(Education),
  skills: z.array(SkillGroup),
  projects: z.array(Project),
  languages: z.array(LanguageItem),
  certifications: z.array(Certification),
  customSections: z.array(CustomSection),
}).superRefine((cv, ctx) => { /* rechazar ids repetidos dentro del documento */ });
export type CvContent = z.infer<typeof CvContent>;

// Lo que guarda una sugerencia o una evidencia del análisis.
export const ElementRef = z.strictObject({
  itemId: Id,
  field: z.enum(["text", "role", "company", "dates", "degree", "institution", "name"]).optional(),
});

// Migraciones: una función pura por versión; se aplican al leer.
const upgrades: Record<number, (doc: any) => any> = { /* 1: v1ToV2, … */ };
export function upgradeCv(raw: unknown): CvContent {
  let doc: any = raw;
  while (doc.schemaVersion < CV_SCHEMA_VERSION) doc = upgrades[doc.schemaVersion](doc);
  return CvContent.parse(doc);
}
```

Decisiones del boceto que conviene revisar:

- Idioma, nombre y etiquetas van en la fila `Cv`, no en el contenido. Son metadatos y no se renderizan.
- Las secciones fijas son claves con nombre, no un array ordenable: el orden lo pone el template (ver la pregunta 4).
- El texto es plano, sin HTML ni Markdown, para que un bullet sea un elemento.

## 12. Preguntas abiertas para el equipo

El [ADR-0005](../adr/0005-cv-como-documento.md) propone una respuesta para cada una, junto con las del issue #7.

1. ¿Documento (A) o tablas (B)? Es la pregunta del spike; queda para el ADR-0005, después del prototipo.
2. El esqueleto (T01, #17) fijó Prisma `^7.10.1` estable, porque `npm` hoy instala 8 RC por defecto [11]. Queda abierto: ¿se usa `prisma-json-types-generator` o un cast después de validar con Zod? ¿Cuándo se reevalúa Prisma 8?
3. ¿El CV enviado se migra solo en memoria (bytes intactos) o también se reescribe en lote? ¿Hasta cuándo se mantienen las migraciones viejas?
4. ¿El usuario puede reordenar secciones, o el orden lo fija el template? Cambia el esquema: claves fijas o array de secciones.
5. ¿Hay texto con formato dentro de un bullet (negrita, links)? Si lo hay, ¿cómo se representa sin perder la identidad del elemento?
6. ¿CV base y versión de CV comparten tabla con un `kind`, o van separados?
7. ¿Qué pasa con una sugerencia cuyo elemento fue borrado? ¿Estado propio, o se oculta?
8. ¿Las fechas se guardan como `YYYY-MM` estructurado o como texto libre («2023 – actualidad»)? Reactive Resume empezó con texto y tuvo que migrar a estructura [24].
9. ¿Foto sí o no (S4, #10)? Con el diseño de esta nota no bloquea el esquema inicial.

## 13. Siguiente paso (2026-11-05; hecho el 2026-11-22, ver §14 y el ADR-0005)

El spike con el equipo, según los criterios de aceptación del issue #7:

- Paquete compartido con el esquema y dos CVs reales del equipo (español e inglés) que validen.
- Prototipo descartable de las dos opciones: crear el CV base, editar un elemento, derivar una versión y congelar el CV enviado. Incluir una migración con transformación sobre un CV enviado.
- ADR-0005 con la decisión (skill `domain-modeling`).
- El prototipo no se mergea.

## 14. Prototipo (2026-11-22)

El [prototipo](2026-11-05-s1-prototipo/README.md) implementa las dos opciones con la misma interfaz:

- `createBase`
- `read`
- `save` (el documento entero, con revisión)
- `editElement`
- `deriveVersion`
- `freezeSubmitted`
- `readSubmitted`

Corre contra PostgreSQL 17 en Docker, con Prisma 7.10.1, sobre los dos CVs de ejemplo. Se reproduce con `npm ci && npm run bench`.

Sentencias SQL (contadas en el driver, con `BEGIN` y `COMMIT`) y mediana en ms, 50 corridas después de calentar, con el CV de 6 puestos:

| Operación | A: documento | B: tablas | B con `relationJoins` |
|---|---|---|---|
| Crear el CV base | 1 / 2,2 | 19 / 33,7 | 19 / 30,6 |
| Leer el CV entero | 1 / 1,2 | 17 / 5,4 | 1 / 5,9 |
| Guardar con un bullet cambiado | 1 / 2,2 | 21 / 18,4 | 5 / 10,2 |
| Guardar reordenando puestos y bullets | 1 / 2,2 | 40 / 37,4 | 24 / 29,4 |
| Editar un elemento | 2 / 3,4 | 5 / 4,5 | 5 / 4,5 |
| Derivar una versión | 2 / 3,4 | 36 / 44,7 | 20 / 37,5 |
| Congelar el CV enviado | 2 / 3,6 | 37 / 46,9 | 21 / 39,0 |
| Leer el CV enviado | 1 / 1,2 | 17 / 4,3 | 1 / 5,9 |

| | A | B |
|---|---|---|
| Modelos de Prisma / líneas del esquema | 2 / 35 | 17 / 226 |
| Líneas del almacenamiento | 93 (+19 de la migración v1 → v2) | 243 |
| Espacio de un CV de 6 puestos (crecimiento real) | 8,3 KB | 11,7 KB en 68 filas |
| Ids al derivar y al congelar | Se conservan | Nuevos; resolver un id del base en la versión cuesta 7 sentencias (`sourceId`) |
| Inmutabilidad del CV enviado | Un trigger en una tabla | Una columna `frozenAt`, un paso de sellado y triggers en 17 tablas |

**Migración con transformación** (`contact.location` de texto a `{ city, country }`), con CVs enviados en la base:

- **A:** la migración se aplica al leer. `readSubmitted` devuelve v2, y los bytes, el `sha256` y los 114 CVs enviados quedan intactos. Leer con la migración tarda lo mismo (1,09 contra 1,13 ms).
- **B:** la migración directa choca con el trigger de inmutabilidad, y además deja la base a medio migrar: Prisma 7.10 no la envolvió en una transacción, y hubo que borrar columnas a mano y marcarla como revertida. La variante que apaga el trigger reescribe los 228 CVs enviados («Córdoba, Argentina» deja de existir), y el cliente anterior ya no puede leerlos.

**Lo que corrige o agrega a esta nota:**

- **B son 17 modelos, no unos 16.** Copiar con `createMany` por tabla exige guardar `cvId` en cada tabla.
- **El guardado por diff de B pierde los tipos de Prisma.** Necesita un tipo escrito a mano, justo en el código más delicado.
- **`relationJoins` deja la lectura de B en una sentencia, pero no la hace más rápida.** Sin esa opción, Prisma 7.10 manda 17 consultas a la vez por la misma conexión, y `pg` avisa que eso deja de funcionar en `pg@9`.
- **La regla de partir por la última coma falla con un CV real** («Rosario, Argentina (open to remote)»). En A el error queda en lo que se muestra; en B queda escrito en los CVs enviados.
- **No se probaron escrituras concurrentes.** El control de revisión de A es una sola sentencia (`UPDATE … WHERE revision = $n`).

## Fuentes

Consultadas el 2026-11-05.

1. Prisma ORM v7, [Working with Json fields](https://www.prisma.io/docs/orm/v7/prisma-client/special-fields-and-types/working-with-json-fields): `JsonValue`, `JsonNull`/`DbNull`, filtros por ruta en PostgreSQL, limitaciones (sin selección de claves, sin filtrar por presencia de clave, sin ordenar por propiedad, sin filtros sobre objetos dentro de arrays en PostgreSQL), recomendación de `prisma-json-types-generator`.
2. [arthurfiorette/prisma-json-types-generator](https://github.com/arthurfiorette/prisma-json-types-generator) (README): `/// [Type]`, namespace `PrismaJson`, «only checks types at compile time», `6.x` requiere Prisma 7.10+, `JsonFilter` sin tipar.
3. Prisma ORM v7, [Prisma schema reference](https://www.prisma.io/docs/orm/v7/reference/prisma-schema-reference): `@default(cuid(2))`, `uuid(4)`, `uuid(7)`, `nanoid()`; `Json` → `jsonb` en PostgreSQL (`@db.JsonB`).
4. Prisma ORM v7, [Composite types](https://www.prisma.io/docs/orm/prisma-client/special-fields-and-types/composite-types): «Composite types are only available with MongoDB».
5. Prisma ORM v7, [Relation queries](https://www.prisma.io/docs/orm/v7/prisma-client/queries/relation-queries): escrituras anidadas transaccionales; `createMany` anidado no admite otro nivel; `orderBy` dentro de `include`.
6. Prisma ORM v7, [TypedSQL](https://www.prisma.io/docs/orm/prisma-client/using-raw-sql/typedsql): archivos `.sql` tipados, `$queryRawTyped`, preview feature `typedSql`.
7. Prisma ORM v7, [Client extensions: result](https://www.prisma.io/docs/orm/prisma-client/client-extensions/result): campos calculados solo desde campos escalares.
8. Prisma ORM v7, [Client extensions: query](https://www.prisma.io/docs/orm/prisma-client/client-extensions/query): `$allModels`, `$allOperations`.
9. Prisma ORM 8, [Author in PSL](https://www.prisma.io/docs/orm/v8/contract-authoring/psl-syntax): *value objects* (`type`), un `jsonb` por campo, listas y anidamiento, `CHECK` de forma, migración al cambiar un *value object*.
10. Prisma, [Prisma ORM 8 closes 330 most requested issues](https://www.prisma.io/blog/prisma-orm-8-closes-330-most-requested-issues) (2026-10-12): RC, GA «later this year», #3219 resuelto con *value objects*, `migration.ts` con `dataTransform`.
11. [Releases de prisma/prisma](https://github.com/prisma/prisma/releases): `7.10.1` es Latest (2026-10-19); `v8.0.0-rc.22` (2026-10-30). `npm view prisma dist-tags`: `latest` = `8.0.0-rc.30`, `prev` = `7.10.1`. `npm view prisma-json-types-generator version`: `6.0.0`.
12. Prisma ORM 8, [Customizing migrations](https://www.prisma.io/docs/orm/prisma-migrate/workflows/customizing-migrations): se edita `migration.ts`, no el SQL; migraciones solo de datos con `prisma migration new`; en PostgreSQL un `db migrate` es una transacción.
13. Prisma, [Extensions](https://www.prisma.io/extensions): `arktype-json` (oficial), `typed-json` y `zod-json` (comunidad), todas para Prisma 8.
14. PostgreSQL 18, [JSON Types](https://www.postgresql.org/docs/current/datatype-json.html): preferir `jsonb`; contención `@>`; GIN `jsonb_ops` frente a `jsonb_path_ops`; índices de expresión; bloqueo de la fila entera al actualizar; documentos como «atomic datum».
15. PostgreSQL 18, [JSON Functions and Operators](https://www.postgresql.org/docs/current/functions-json.html): `jsonb_path_query`, `jsonb_path_exists`, `jsonb_set`, `jsonb_to_recordset`, `JSON_TABLE`, modos `lax`/`strict` y filtros `? (...)`.
16. PostgreSQL, [Release 17](https://www.postgresql.org/docs/17/release-17.html): agrega `JSON_TABLE()` y las funciones SQL/JSON.
17. PostgreSQL 18, [UUID Functions](https://www.postgresql.org/docs/current/functions-uuid.html): `uuidv7()`, `uuidv4()`, `gen_random_uuid()`.
18. PostgreSQL 18, [Trigger Functions (PL/pgSQL)](https://www.postgresql.org/docs/current/plpgsql-trigger.html): triggers `BEFORE UPDATE` que pueden lanzar un error.
19. Zod 4, [JSON Schema](https://zod.dev/json-schema): `z.toJSONSchema()`, draft 2020-12 por defecto, tipos no representables (transformaciones, fechas), `z.fromJSONSchema()` experimental.
20. Zod 4, [Defining schemas](https://zod.dev/api): `z.uuid()`, `z.cuid2()`, `z.discriminatedUnion`, `z.strictObject` (rechaza claves desconocidas), `z.looseObject`, `z.object` (las elimina).
21. JSON Resume, [schema.json](https://raw.githubusercontent.com/jsonresume/resume-schema/master/schema.json): secciones, fechas `YYYY[-MM[-DD]]`, sin ids por ítem, `meta.version`, `basics.image` como URL, `additionalProperties: true`.
22. Reactive Resume, [`packages/schema/src/resume/data.ts`](https://github.com/reactive-resume/reactive-resume/blob/319e3d2cff301c1890bda4e168d87f14afa9577d/packages/schema/src/resume/data.ts) (commit `319e3d2`): `resumeDataSchema` (`z.looseObject`), `id` por ítem y rol, `customSections` como `z.discriminatedUnion("type", …)`, `pictureSchema` con estilos, descripciones en HTML, `.catch(...)` como valor por defecto, `parseResumeData`.
23. Reactive Resume, [`packages/db/src/schema/resume.ts`](https://github.com/reactive-resume/reactive-resume/blob/319e3d2cff301c1890bda4e168d87f14afa9577d/packages/db/src/schema/resume.ts): `resume.data` y `resume_version.data` como `jsonb` tipado con `$type<ResumeData>()`; las versiones son snapshots completos.
24. Reactive Resume, [`packages/schema/src/resume/dates.ts`](https://github.com/reactive-resume/reactive-resume/blob/319e3d2cff301c1890bda4e168d87f14afa9577d/packages/schema/src/resume/dates.ts): `upgradeResumeDates`, «Read-time upgrade for resumes saved before structured dates».
25. MDN, [Crypto: randomUUID()](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/randomUUID): UUID v4, contexto seguro, disponible en todos los navegadores desde marzo de 2022.
26. `npm view zod version`: `4.6.7`.
