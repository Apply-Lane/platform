---
status: accepted
date: 2026-11-22
---

# El contenido del CV se guarda como un documento JSON validado por el esquema del back; el resto del dominio, en tablas

El ADR-0001 hace del esquema del CV la pieza más estable del sistema, y el ADR-0002 pide que el CV enviado no cambie nunca. Decidimos guardar el contenido de cada CV (base, versión y enviado) como un documento `jsonb`, validado por un único esquema en `back/src/cv` que también define el contrato con el front. La cuenta, las ofertas, las postulaciones, las sugerencias y los eventos van en tablas relacionales. La evidencia está en la [nota de S1](../research/2026-11-05-s1-como-se-guarda-el-cv.md) (§14, prototipo medido) y en su [prototipo](../research/2026-11-05-s1-prototipo/README.md).

## 1. Documento JSON, no tablas por sección

| Prototipo, CV de 6 puestos | A: documento `jsonb` | B: tablas por sección |
|---|---|---|
| Modelos de Prisma para el contenido | 2 | 17 |
| Leer el CV entero para el editor | 1 sentencia, 1,2 ms | 17 sentencias, 5,4 ms |
| Guardado automático con un bullet cambiado | 1 sentencia, 2,2 ms | 21 sentencias, 18 ms |
| Guardado que reordena puestos y bullets | 1 sentencia, 2,2 ms | 40 sentencias, 37 ms |
| Derivar una versión | 2 sentencias, 3,4 ms | 36 sentencias, 45 ms |
| Congelar el CV enviado | 2 sentencias, 3,6 ms | 37 sentencias, 47 ms |
| Código del almacenamiento | 93 líneas | 243 líneas, con el diff del guardado sin tipos de Prisma |
| Ids de los elementos al derivar una versión | Se conservan | Cambian: hay que seguir `sourceId` en 7 tablas |
| Migrar el esquema con CVs enviados | Al leer, en memoria: los bytes y el hash del enviado no cambian | La migración choca con el trigger de inmutabilidad, o hay que apagarlo y reescribir los enviados |

Las métricas de §5.10 no leen el contenido del CV (nota, §7), así que las tablas no ganan nada en el MVP. Lo que se resigna: la base no garantiza la forma del documento ni las claves foráneas entre una sugerencia y su elemento. Las dos cosas quedan a cargo del esquema y del módulo `cv`.

*Descartado: tablas por sección* (B en el prototipo). *Descartado: los value objects de Prisma 8* (son RC, y su `CHECK` obliga a que todo documento tenga la forma actual, lo que choca con no reescribir el CV enviado; nota, §5).

## 2. Las secciones tienen orden fijo

El contenido tiene una clave por sección (`experience`, `education`…), y el orden lo pone el template. Reordenar secciones queda fuera del MVP. Si se suma después, es un campo nuevo (`sectionOrder`) con una migración que solo agrega.

*Descartado: un array de secciones reordenables* (cambia la forma de todo el esquema por algo que ningún ticket del MVP pide; T06 #22 ya lo sacó).

## 3. El texto de un bullet es plano

Cada bullet es `{ id, text }` con texto sin formato. El ATS lee texto plano, y una sugerencia reemplaza un bullet entero. Los links van en campos propios (`contact.links`, `projects[].url`), no dentro del texto. **Se decide junto con S3 (#9):** si S3 elige un editor con formato, este punto se revisa antes de aceptar el ADR.

## 4. Las fechas admiten el año solo

Una fecha es `YYYY` o `YYYY-MM`, y un rango es `{ start, end, current }`. El esquema acepta el año solo: los CVs reales del equipo lo usan en educación y proyectos. Que un puesto sin mes es un riesgo para el ATS (nota de filtros ATS, RChilli) lo informa el análisis (T12, #28), no el esquema.

*Descartado: exigir mes* (bloquearía CVs reales por algo que es un hallazgo del análisis, no un error de datos). *Descartado: texto libre* («2023 – actualidad»: no se puede calcular años de experiencia; Reactive Resume tuvo que migrar a fechas estructuradas).

## 5. El esquema son los DTOs del back, y llega al front por `openapi.json`

El esquema está en `back/src/cv/cv-content.dto.ts`, escrito con `class-validator` y `@ApiProperty`, las mismas herramientas que el resto de la API (P09). Hay una sola definición:

- La API valida con el mismo pipe estricto: campos desconocidos rechazados y un error por campo (`experience.0.bullets.1.text`).
- Al leer un documento guardado, `validateCvContent` aplica las mismas reglas y además rechaza ids repetidos.
- Swagger lo publica en `openapi.json`, y el front lo recibe tipado (`components["schemas"]["CvContentDto"]`).

Un email o teléfono con formato inválido **no** bloquea el guardado, como pide T04: el back lo informa como aviso junto con el CV guardado, y el front lo muestra. El front no repite las reglas.

*Descartado: Zod con un adaptador a OpenAPI* (era la propuesta de la nota antes de la actualización del ADR-0004; sería un segundo sistema de validación con su propio mapeo de errores, en paralelo al de P09). *Descartado: validar el formato del email como error* (cada guardado automático fallaría mientras el usuario escribe).

## 6. Borrar un CV base no borra sus versiones ni su historia

Las versiones son copias completas, así que sobreviven. Cada versión guarda al derivarse de qué CV base salió: `baseCvId`, que pasa a `NULL` si el base se borra, más el nombre del base y la fecha de derivación. Así «de qué CV base salió» sigue visible (anti-objetivo 6), y el CV base se borra de verdad.

*Descartado: borrar en cascada* (pierde versiones e historial). *Descartado: borrado lógico* (lo que el usuario borró seguiría en su base, en contra del control total sobre sus datos).

## 7. Duplicar un CV base da ids nuevos

El duplicado es un CV base nuevo e independiente: todos sus elementos reciben ids nuevos. En cambio, derivar una versión **conserva** los ids (decisión 1), porque la versión sí desciende del base y el historial compara elemento con elemento.

*Descartado: conservar los ids en el duplicado* (dos CVs independientes con los mismos ids confunden el historial de sugerencias entre CVs).

## 8. El CV enviado guarda el contenido y el PDF exportado

El CV enviado guarda:

- el contenido, con `schemaVersion` y su `sha256`;
- los bytes del PDF que se exportó (40 a 63 KB según S2), con su `sha256` y la versión del template.

Una tabla propia del módulo `cv`, sin ninguna operación que la modifique y con un trigger que rechaza `UPDATE` y `DELETE` (probado en el prototipo). Con el contenido solo no alcanza: si cambia el template, volver a exportar daría otro archivo, y «tal como se envió» es el PDF. Con el PDF solo tampoco: las métricas y el análisis necesitan la estructura. Se cruza con la pregunta 5 de D03 (#69).

## 9. Se guarda el documento entero, con número de revisión, y el deshacer vive en el front

- El guardado automático manda el documento completo y la `revision` que leyó.
- El back guarda solo si la revisión coincide: `UPDATE … WHERE revision = $n` en una sentencia, como en el prototipo.
- Si no coincide, responde 409 `conflict` con la revisión actual, y el front avisa que el CV cambió en otra pestaña.
- El deshacer es una pila de documentos en memoria del front: deshacer es otra edición que se guarda. No sobrevive a recargar la página.

*Descartado: guardar operaciones por elemento* (más código en los dos lados sin ganancia para un usuario local). *Descartado: un historial de deshacer en el servidor* (las versiones y los CVs enviados ya guardan la historia que importa).

## Forma en el back

- Tabla `cv` con el contenido (`jsonb`), `kind` (`BASE` o `VERSION`), `schemaVersion` y `revision`. Tabla `submitted_cv` aparte, con el trigger.
- Las dos son del módulo `cv` (ADR-0006, `/// @module cv`). Adentro de `cv`, **un repositorio interno** hace todas las lecturas y escrituras del contenido:
  1. valida el documento (`validateCvContent`);
  2. aplica las migraciones de esquema al leer;
  3. controla la revisión al guardar;
  4. no reescribe nunca el CV enviado.
  
  Es la excepción a «sin repositorios» del ADR-0006, que descarta los genéricos: acá hay lógica de persistencia de verdad.
- **Migraciones de esquema:** una función pura por versión (`v1 → v2`), con los CVs de ejemplo como fixtures. Se aplican al leer; el CV base o la versión se guarda migrado la próxima vez que se edita, y el CV enviado se migra solo en memoria. Las funciones viejas se conservan mientras haya CVs enviados en esa versión.
- **Tipos de Prisma:** el campo `Json` se castea al tipo del DTO después de validar; no hace falta `prisma-json-types-generator`.

## Consecuencias

- El esquema del CV vive en `back/src/cv` y el front lo recibe por `npm run api:sync`. Un cambio que no es solo agregar un campo opcional sube `schemaVersion` y suma una función de migración.
- Los dos CVs de ejemplo (`back/test/fixtures/cv/`) son los datos de prueba del esquema, de las migraciones y de S2.
- Consultas sobre el contenido (post-MVP, mejora continua): `JSON_TABLE` o `jsonb_path_query` con TypedSQL (nota, §7).
- **Hallazgo del prototipo, para todo el back:** con Prisma 7.10, `prisma migrate deploy` no envolvió en una transacción una migración que falló a mitad de camino, y la base quedó a medio migrar. Antes de la primera migración que toque datos, hay que confirmar si alcanza con escribirla dentro de `BEGIN; … COMMIT;` y dejar la regla en `back/AGENTS.md`.

## Actualización (2026-11-23): exportaciones, avisos y borrado del CV enviado

Al cerrar S2 ([ADR-0007](0007-pdf-y-vista-previa.md)) se revisaron las decisiones 5 y 8 pensando en el despliegue multiusuario (alcance §8, punto 8). Donde este ADR dice otra cosa, manda esta actualización.

- **Cada exportación queda guardada.** Tabla `cv_export`, del módulo `cv`, sin ninguna operación que la modifique. Cada fila guarda:
  - el contenido y su `revision`;
  - la versión del template (`CV_TEMPLATE_VERSION`);
  - el PDF en `bytea`;
  - los dos sha256.
- **El CV enviado copia una exportación.** Al registrar la postulación, el CV enviado copia la última exportación de la versión. No apunta a ella: copiar unos 60 KB permite podar exportaciones después sin tocar lo inmutable. Si la `revision` de la versión cambió después de exportar, el front avisa y ofrece exportar de nuevo. Ese comportamiento (la última por defecto, el aviso, y si hay o no un selector de exportaciones) lo confirma producto en la pregunta 5 de D03 (#69).
- **El trigger del CV enviado rechaza solo `UPDATE`.** Borrar lo hace únicamente `cv`, al borrar la postulación (si D03 lo permite, pregunta 11) o la cuenta (la política de datos del despliegue lo va a exigir). Borrar no es cambiar: lo que queda nunca difiere de lo que se envió.
- **Avisos.** La respuesta de leer el CV y la de guardarlo llevan `warnings: FieldProblemDto[]`, con la misma forma por campo que los errores de P09. Si fueran solo en el guardado, las marcas del editor desaparecerían al reabrirlo. Los avisos se calculan, no se guardan, y cubren solo problemas de formato de un campo, sin contexto de oferta (email, teléfono). Lo que depende de la oferta o del CV entero es del análisis (T12, #28).

*Descartado: generar el PDF al registrar la postulación* (falla en el caso de D03: exportar, editar y registrar días después; además, si Chrome guarda la fecha de creación en el PDF, volver a exportar no reproduce el sha256, algo a confirmar en T08). *Descartado: una clase abstracta para guardar los PDFs* (sería una interfaz con una sola implementación, que el ADR-0006 descarta; en `bytea`, el PDF queda cubierto por el trigger, la transacción y el backup de la base, y el repositorio interno de `cv` ya es el punto de cambio si al desplegar pasa a un bucket).

## Actualización (2026-12-24): las exportaciones construidas (T08)

- **Una exportación por `revision` y versión del template**, con una restricción única. Exportar otra vez lo mismo devuelve la fila que ya está, con su PDF: un doble clic no deja dos exportaciones ni dos eventos.
- **Quien exporta manda la `revision` que ve.** Si no es la última, 409: nadie se lleva un PDF distinto de lo que tenía en pantalla.
- **Volver a imprimir no reproduce el sha256 del PDF.** Chrome escribe la fecha de creación en el archivo, como sospechaba la actualización anterior. El PDF guardado es la única copia exacta. El sha256 del contenido sí se puede repetir: se calcula con las claves en orden, porque `jsonb` no conserva el que tenían.
- **Provisorio: el evento `cv.exported` se registra después de guardar la fila**, y solo si es nueva, porque `record` no entra en la transacción del área. Si el back se cae justo entre las dos cosas, ese evento falta y volver a exportar no lo repone.
- **Un CV con exportaciones no se borra** (la clave foránea lo impide). Qué pasa con ellas al borrar un CV lo decide el ticket que sume el borrado: ver la actualización de T09.

## Actualización (2026-12-24): qué avisos trae el CV

**Propuesta, a confirmar por el equipo.** La actualización anterior dice que los avisos cubren solo el formato de un campo. Al hacer editable la experiencia (T05, #21) hicieron falta otros dos, que el back ya devuelve. Si se confirma, este punto reemplaza al de «Avisos» de esa actualización.

- **Un aviso cubre lo que se decide mirando un solo elemento del CV**, sea el contacto o un puesto:
  - el formato de un campo, que incluye un año imposible;
  - un campo obligatorio vacío;
  - el orden de sus fechas: un fin anterior al inicio.
- **Lo que depende de la oferta o del CV entero sigue siendo del análisis** (T12, #28): por ejemplo, puestos que se superponen, huecos entre fechas o una sección que falta.
- Lo demás no cambia: se calculan, no se guardan y no bloquean el guardado.

## Actualización (2026-12-24): duplicar, renombrar y borrar un CV base (T09)

- **Borrar un CV base borra también sus exportaciones**, en la misma transacción. No se pierde nada de lo enviado: el CV enviado copia la exportación y no apunta a ella. Los eventos `cv.exported` quedan, porque el registro de métricas solo se agrega.
- **La clave foránea de `cv_export` sigue impidiendo el borrado**, a propósito: así los datos de ejemplo no pueden llevarse una exportación del usuario. El único que las borra es `CvRepository.deleteBase`.
- **Lo que cuelga de un CV en otro módulo** lo resuelve la tabla de ese módulo, con el `onDelete` de su clave foránea: `Cascade` si se borra con el CV, `SetNull` para el `baseCvId` de una versión (decisión 6). `cv` no conoce esas tablas.
- **El idioma sube la `revision`**, porque cambia los títulos y las fechas del papel. El nombre no: exportar de nuevo devuelve la misma exportación, y el archivo baja con el nombre actual.
- **Cambiar el nombre o el idioma es un `PATCH` con solo lo que cambió**: una lista vieja no revierte lo que otra pestaña cambió en el otro campo.
- **Un guardado repetido se reconoce solo si el CV va por la revisión siguiente** a la que se mandó. Más adelante hubo otro cambio, que puede ser el idioma, y es un conflicto.
