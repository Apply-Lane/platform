# Prototipo del spike S1 (#7): documento `jsonb` o tablas por sección

Prototipo descartable de la [nota de S1](../2026-11-05-s1-como-se-guarda-el-cv.md). **No es código de producto** y `back/` no lo importa: sirve como evidencia para el ADR-0005. Implementa las dos opciones de §2 de la nota detrás de la misma interfaz y las mide con los dos CVs de ejemplo del back (`back/test/fixtures/cv/cv-es.json` y `cv-en.json`, sintéticos, sin datos personales).

## Cómo correrlo

Hace falta Node 22 y el PostgreSQL 17 del repo levantado (`docker compose up -d db` en la raíz: `localhost:5432`, usuario y contraseña `applylane`). Desde esta carpeta:

```sh
npm ci && npm run bench
```

Tarda alrededor de un minuto. Borra y vuelve a crear las bases `s1_proto_a` y `s1_proto_b` (no toca `applylane` ni `applylane_test`), aplica las migraciones con `prisma migrate deploy`, genera los clientes, corre todo, imprime las tablas de abajo y escribe `results.json`. Para otro servidor: `S1_PG=postgresql://usuario:clave@host:puerto npm run bench`.

## Qué hay

| Archivo | Qué es |
|---|---|
| `cv.ts` | Tipo `CvContent` (la forma de los fixtures), la interfaz `CvStore` que implementan las dos opciones, `RevisionConflict` y el hash canónico. |
| `a/schema.prisma`, `a/migrations/` | Opción A: `Cv` (`kind` BASE o VERSION, `baseCvId`, `revision`, `schemaVersion`, `content jsonb`) y `SubmittedCv` (`content jsonb`, `schemaVersion`, `contentSha256`), con un trigger `BEFORE UPDATE OR DELETE` que lanza un error. |
| `a/store.ts`, `a/upgrade.ts` | `DocumentCvStore` y la cadena de migraciones del documento (`upgrade`, v1 → v2), aplicada al leer. |
| `b/schema.prisma`, `b/migrations/` | Opción B: `Cv` más 16 tablas de contenido, con `position` y `sourceId`. El CV enviado es `Cv.kind = SUBMITTED` sellado con `frozenAt`; una función de trigger compartida rechaza INSERT, UPDATE y DELETE en las 16 tablas, y otra rechaza cambios en la fila `Cv` sellada. |
| `b/store.ts` | `TablesCvStore`: mapeo objeto ↔ filas en las dos direcciones, guardado por diff, copia profunda. |
| `b/migrations-v2/` | Dos variantes de la migración v1 → v2 de B: la directa y la que deshabilita el trigger durante el backfill. El runner las aplica con `prisma migrate deploy`. |
| `bench.ts` | El runner: correctitud, mediciones, migración y reporte. |
| `results.json` | La salida de la última corrida, la que está copiada abajo. |

## Qué se mide y cómo

- **Interfaz común** (`CvStore`): `createBase`, `read` (devuelve `{ content, revision }` con la forma exacta del fixture), `save` (el editor manda el documento entero con la revisión esperada; si no coincide, `RevisionConflict`), `editElement(cvId, { itemId, field? }, value)`, `deriveVersion`, `freezeSubmitted` y `readSubmitted`. Las dos agregan `resolve(cvId, elementId)` para la prueba de identidad.
- **Sentencias SQL**: se cuentan en el driver (`pg.Client.prototype.query`), así que incluyen `BEGIN` y `COMMIT`. El log `$on('query')` de Prisma 7.10 muestra `COMMIT` pero no `BEGIN`.
- **Latencia**: mediana y p95 de 50 corridas tras 5 de calentamiento, con `performance.now()` alrededor de la llamada al store. Cada `createBase` recibe el fixture con ids nuevos (en B la clave primaria es global y el mismo JSON no se puede insertar dos veces). `save (1 bullet)` cambia el texto de un bullet; `save (reordena)` alterna entre el orden original y los puestos y sus bullets invertidos.
- **B+joins**: la misma implementación de B con el preview feature `relationJoins` de Prisma 7.10, que trae el CV con un solo `SELECT` con joins laterales. El runner genera ese cliente aparte; no es estable.
- **Almacenamiento**: en A, `pg_column_size(content)` y el largo del JSON como texto; en B, filas por CV y suma de `pg_column_size(fila)`. En las dos, el crecimiento de `pg_total_relation_size` (tablas, índices y TOAST) al insertar 100 CVs en tablas recién creadas, dividido por 100.
- **Código**: líneas no vacías, contadas con el compilador de TypeScript. «Propias» son las del método; «con helpers» suma, una vez cada uno, las funciones, constantes y tipos del módulo que el método alcanza. En A, `read`, `readSubmitted`, `editElement` y `resolve` alcanzan `upgrade.ts`, que incluye las 13 líneas de la migración v1 → v2.
- **Identidad**: tras `deriveVersion` y tras un `save` que reordena puestos y bullets, el id del tercer bullet del primer puesto del CV base tiene que resolver al mismo texto en la versión.
- **Inmutabilidad**: UPDATE, INSERT y DELETE por SQL directo sobre el CV enviado, y en B también `save()` del store sobre el enviado.
- **Migración con transformación**: `contact.location` pasa de texto libre a `{ city, country }`, cortando en la última coma, con CVs enviados en la base.

## Resultados

Corrida del 2026-11-22 en una Mac con Intel Core i7-9750H, PostgreSQL 17.11 en Docker (`postgres:17-alpine`), Node 22.23, Prisma 7.10.1 con `@prisma/adapter-pg`. Los tiempos dependen de la máquina; las sentencias y los bytes no.

PostgreSQL 17.11, 50 corridas por operación tras 5 de calentamiento. Sentencias = round trips al driver pg, incluye BEGIN/COMMIT.

#### cv-es.json

| Operación | A: sent. | A: mediana / p95 ms | B: sent. | B: mediana / p95 ms | B+joins: sent. | B+joins: mediana / p95 ms |
|---|---:|---:|---:|---:|---:|---:|
| createBase | 1 | 2.15 / 2.65 | 19 | 33.68 / 67.08 | 19 | 30.61 / 35.87 |
| read | 1 | 1.22 / 2.31 | 17 | 5.36 / 7.13 | 1 | 5.88 / 7.86 |
| save (1 bullet) | 1 | 2.15 / 2.55 | 21 | 18.43 / 20.68 | 5 | 10.22 / 11.42 |
| save (reordena) | 1 | 2.19 / 3.13 | 40 | 37.41 / 42.24 | 24 | 29.39 / 31.66 |
| editElement | 2 | 3.38 / 3.86 | 5 | 4.52 / 5.57 | 5 | 4.45 / 5.45 |
| deriveVersion | 2 | 3.41 / 4.30 | 36 | 44.71 / 49.88 | 20 | 37.45 / 45.57 |
| freezeSubmitted | 2 | 3.60 / 4.54 | 37 | 46.90 / 65.10 | 21 | 38.96 / 46.00 |
| readSubmitted | 1 | 1.17 / 1.39 | 17 | 4.27 / 6.18 | 1 | 5.93 / 6.79 |

#### cv-en.json

| Operación | A: sent. | A: mediana / p95 ms | B: sent. | B: mediana / p95 ms | B+joins: sent. | B+joins: mediana / p95 ms |
|---|---:|---:|---:|---:|---:|---:|
| createBase | 1 | 3.49 / 5.34 | 15 | 19.35 / 20.72 | 15 | 19.33 / 26.17 |
| read | 1 | 1.43 / 1.85 | 17 | 4.15 / 6.07 | 1 | 5.35 / 6.50 |
| save (1 bullet) | 1 | 1.64 / 2.62 | 21 | 18.04 / 23.69 | 5 | 9.40 / 10.11 |
| save (reordena) | 1 | 1.54 / 1.68 | 26 | 22.67 / 23.99 | 10 | 14.59 / 17.04 |
| editElement | 2 | 3.47 / 6.69 | 5 | 4.49 / 5.07 | 5 | 4.37 / 5.62 |
| deriveVersion | 2 | 2.71 / 3.72 | 32 | 34.00 / 39.05 | 16 | 25.74 / 28.90 |
| freezeSubmitted | 2 | 2.77 / 3.84 | 33 | 35.54 / 45.90 | 17 | 26.70 / 28.79 |
| readSubmitted | 1 | 0.95 / 1.03 | 17 | 5.76 / 9.14 | 1 | 5.32 / 5.86 |

#### Almacenamiento por CV

| CV | A: content (pg_column_size) | A: JSON como texto | A: crecimiento por CV | B: filas | B: bytes de filas | B: crecimiento por CV |
|---|---:|---:|---:|---:|---:|---:|
| es | 6829 | 9205 | 8274 | 68 | 9009 | 11715 |
| en | 4004 | 3668 | 5489 | 30 | 3463 | 5571 |

#### Líneas no vacías de implementación (propias / con helpers alcanzables)

| Operación | A | B |
|---|---:|---:|
| createBase | 7 / 8 | 7 / 90 |
| read | 4 / 22 | 4 / 86 |
| save | 8 / 9 | 9 / 114 |
| editElement | 7 / 47 | 14 / 63 |
| deriveVersion | 8 / 8 | 3 / 159 |
| freezeSubmitted | 13 / 13 | 3 / 159 |
| readSubmitted | 4 / 22 | 4 / 86 |
| resolve | 4 / 35 | 11 / 59 |
| archivo store.ts completo | 93 (+ upgrade.ts 19) | 243 |
| schema.prisma: modelos / líneas | 2 / 35 | 17 / 226 |
| migración inicial: líneas / de triggers | 35 / 7 | 301 / 37 |

#### Identidad e inmutabilidad

- A es: round trip OK, diff save OK, la versión conserva los ids del base: true, el enviado conserva los ids de la versión: true, sentencias para resolver un id del base en la versión: 1 (tras reordenar: 1).
  - UPDATE SubmittedCv.content: rechazado: SubmittedCv 01a205d4-e11b-71cf-abc6-e2f5337a2f7c is immutable
  - DELETE SubmittedCv: rechazado: SubmittedCv 01a205d4-e11b-71cf-abc6-e2f5337a2f7c is immutable
- A en: round trip OK, diff save OK, la versión conserva los ids del base: true, el enviado conserva los ids de la versión: true, sentencias para resolver un id del base en la versión: 1 (tras reordenar: 1).
  - UPDATE SubmittedCv.content: rechazado: SubmittedCv 01a205d4-e5c9-7449-8d7b-90d1322646ff is immutable
  - DELETE SubmittedCv: rechazado: SubmittedCv 01a205d4-e5c9-7449-8d7b-90d1322646ff is immutable
- B es: round trip OK, diff save OK, la versión conserva los ids del base: false, el enviado conserva los ids de la versión: false, sentencias para resolver un id del base en la versión: 7 (tras reordenar: 7).
  - UPDATE ExperienceBullet.text: rechazado: ExperienceBullet of submitted Cv 01a205d4-eb30-77fe-8bf7-ae8364a2b343 is immutable
  - UPDATE CvContact.location: rechazado: CvContact of submitted Cv 01a205d4-eb30-77fe-8bf7-ae8364a2b343 is immutable
  - INSERT ExperienceBullet: rechazado: ExperienceBullet of submitted Cv 01a205d4-eb30-77fe-8bf7-ae8364a2b343 is immutable
  - DELETE Skill: rechazado: Skill of submitted Cv 01a205d4-eb30-77fe-8bf7-ae8364a2b343 is immutable
  - UPDATE Cv.frozenAt = NULL: rechazado: Cv 01a205d4-eb30-77fe-8bf7-ae8364a2b343 is submitted and immutable
  - store.save() sobre el enviado: rechazado: Database error. Code: `P0001`. Message: `Cv 01a205d4-eb30-77fe-8bf7-ae8364a2b343 is submitted and immutable`
- B en: round trip OK, diff save OK, la versión conserva los ids del base: false, el enviado conserva los ids de la versión: false, sentencias para resolver un id del base en la versión: 7 (tras reordenar: 7).
  - UPDATE ExperienceBullet.text: rechazado: ExperienceBullet of submitted Cv 01a205d5-1ab3-751b-ac2e-99bcb2399d28 is immutable
  - UPDATE CvContact.location: rechazado: CvContact of submitted Cv 01a205d5-1ab3-751b-ac2e-99bcb2399d28 is immutable
  - INSERT ExperienceBullet: rechazado: ExperienceBullet of submitted Cv 01a205d5-1ab3-751b-ac2e-99bcb2399d28 is immutable
  - DELETE Skill: rechazado: Skill of submitted Cv 01a205d5-1ab3-751b-ac2e-99bcb2399d28 is immutable
  - UPDATE Cv.frozenAt = NULL: rechazado: Cv 01a205d5-1ab3-751b-ac2e-99bcb2399d28 is submitted and immutable
  - store.save() sobre el enviado: rechazado: Database error. Code: `P0001`. Message: `Cv 01a205d5-1ab3-751b-ac2e-99bcb2399d28 is submitted and immutable`

#### Migración v1 → v2 de contact.location

- A: readSubmitted con upgrade al leer devuelve es v2 {"city":"Córdoba","country":"Argentina"}; en v2 {"city":"Rosario","country":"Argentina (open to remote)"}.
  - Bytes guardados antes: es 6820 B sha256(db) e29a14f74018…, en 3944 B sha256(db) f1ccb3a31de9…. Después: es 6820 B sha256(db) e29a14f74018…, en 3944 B sha256(db) f1ccb3a31de9…. Sin cambios: true. Los 114 CVs enviados sin cambios: true. contentSha256 sigue coincidiendo: true.
  - CV base leído en v2 y guardado (escritura perezosa): schemaVersion 2, location {"city":"Córdoba","country":"Argentina"}.
  - readSubmitted mediana / p95: v1 1.07 / 1.15 ms, v2 con upgrade 1.06 / 1.17 ms.
- B: 228 CVs enviados congelados antes de migrar.
  - Intento 1 (20261122000002_contact_location_v2): exit 1, Error: P3018 / ERROR: CvContact of submitted Cv 01a205d4-eb30-77fe-8bf7-ae8364a2b343 is immutable. Columnas de CvContact después: cvId, fullName, headline, email, phone, location, city, country. En _prisma_migrations queda sin terminar: 20261122000002_contact_location_v2.
  - migrate deploy otra vez: exit 1, Error: P3009. Reversión a mano: ALTER TABLE "CvContact" DROP COLUMN "city", DROP COLUMN "country". migrate resolve --rolled-back: exit 0.
  - Intento 2 (20261122000003_contact_location_v2_disable_trigger): exit 0. Columnas: cvId, fullName, headline, email, phone, city, country. Filas de contacto de CVs enviados reescritas: 228 de 228. Trigger después: habilitado.
  - Contacto del CV enviado (es) antes: "Córdoba, Argentina"; después: city "Córdoba", country "Argentina", sin columna location.
  - readSubmitted con el cliente v1 tras migrar: The column `CvContact.location` does not exist in the current database.

## Lectura

**Sentencias y latencia.** A resuelve cada operación con 1 o 2 sentencias y entre 1 y 4 ms. B necesita entre 15 y 40 sentencias para crear, guardar y copiar, 17 para leer y 5 para editar un elemento, con medianas de entre 4 y 47 ms. Lo que más le cuesta a B es lo que el editor hace todo el tiempo: el autosave de un bullet son 21 sentencias (17 son la lectura del CV para calcular el diff) y derivar una versión o congelar el CV enviado son 32 a 37. `relationJoins` baja la lectura a 1 sentencia, pero no la latencia: el `SELECT` con joins laterales tarda lo mismo o un poco más que las 17 consultas. Mejora el guardado (de 21 a 5 sentencias, la mitad del tiempo) porque saca 16 viajes de una transacción. Es un preview feature.

**Almacenamiento.** Por fila los dos guardan casi lo mismo (9205 bytes de JSON contra 9009 de filas en el CV largo). Con índices, cabeceras de fila y TOAST, B crece 1,4 veces más con el CV largo y casi igual con el corto. Ninguno de los dos números pesa con decenas o cientos de CVs por usuario.

**Código.** B lleva 243 líneas de store contra 93 (+19 de `upgrade.ts`) de A, 17 modelos y 226 líneas de esquema contra 2 y 35, y 37 líneas de triggers contra 7. Casi todo el código de B es el mapeo objeto ↔ filas (`toRows` y `toContent`) y el diff (`applyDiff`). Para no escribir 16 veces el mismo diff, el diff y `editElement` usan los delegados de Prisma a través de un tipo `Delegate` escrito a mano (`as unknown as Delegate`): en el código más delicado de B, Prisma ya no tipa nada.

**Identidad.** En A el id del base sirve tal cual en la versión y en el CV enviado: 1 sentencia para resolverlo, antes y después de reordenar. En B la versión y el enviado tienen ids nuevos (la clave primaria es global) y el id del base se resuelve siguiendo `Cv.sourceCvId` y `sourceId` tabla por tabla: 7 sentencias en este prototipo, y una sugerencia que apunta a la versión tiene que guardar el id de la versión, no el del base. El reordenamiento no rompe nada en ninguna de las dos: el diff de B conserva los ids de los elementos que no cambiaron. Además, en B un `ElementRef` (`itemId`, `field`) no dice en qué tabla está el elemento: `editElement` prueba las tablas que tienen ese campo (`text` está en el resumen y en cuatro tablas de bullets).

**Inmutabilidad.** Las dos rechazan toda escritura por SQL sobre el CV enviado. A lo logra con un trigger en una tabla. B necesita la columna `frozenAt`, un paso de sellado al final de `freezeSubmitted` y triggers en las 17 tablas; sin el sellado, la misma copia que congela el CV no podría insertar sus filas.

**Migración v1 → v2.** En A no hay DDL: `upgrade` corre al leer, el CV enviado sale en v2 y sus bytes y su sha256 en la base no cambian; el CV base se guarda en v2 la próxima vez que se escribe. El upgrade no se nota en la latencia de `readSubmitted`. En B la migración directa falla en el trigger, como se esperaba, pero además falla a medias: `prisma migrate deploy` de Prisma 7.10 no la corrió en una transacción, así que las columnas `city` y `country` quedaron creadas, la migración quedó marcada como fallida y todo `migrate deploy` posterior se corta con P3009. Para salir hubo que borrar las columnas a mano y marcarla con `migrate resolve --rolled-back`. La única variante que pasa deshabilita el trigger durante el backfill, y reescribe las filas de contacto de los 228 CVs enviados de la base: el texto «Córdoba, Argentina» que se envió ya no existe en ninguna parte. Después de migrar, el cliente v1 ya no puede leer el CV enviado: B además necesita regenerar el cliente y cambiar `toRows` y `toContent`, que este prototipo no hizo.

**Un caso que la regla de la coma no resuelve.** El CV en inglés tiene «Rosario, Argentina (open to remote)», que queda como `country: "Argentina (open to remote)"`. Pasa en las dos opciones. En A el error queda en la vista en memoria y se corrige cambiando `upgrade`; en B queda escrito en los CVs enviados.

## Qué contradice o matiza la nota

- La nota (§5) dice que en Prisma 8 «un `db migrate` es una transacción» en PostgreSQL. En Prisma 7.10, la versión fijada en el back, `migrate deploy` no envolvió la migración en una transacción: un fallo a mitad de camino deja la base a medio migrar. Afecta a cualquier migración del back, no solo a B. Una migración con DDL y backfill tiene que traer su propio `BEGIN`/`COMMIT` o ser idempotente.
- La nota (§2) cuenta «unos 16 modelos» para B. Con el CV enviado en las mismas tablas, el prototipo tiene 17 (`Cv` + 16 de contenido). Para que los triggers y las lecturas no recorran la jerarquía, cada tabla lleva `cvId` aunque sea hija de otra (un bullet tiene `experienceId` y `cvId`), con un índice por `cvId`.
- La nota (§4) dice que la copia en B necesita «una inserción por nivel en `$transaction`». Con `cvId` en todas las tablas alcanza un `createMany` por tabla (hasta 16 por copia) más la lectura del original.
- La nota (§3) presenta la clave foránea como la ventaja real de B para la identidad. Es cierto para el borrado, pero una sugerencia que apunta a un bullet de la versión no puede apuntar al mismo bullet del base o del enviado sin `sourceId`.
- La nota (§9) dice que leer en B es «`include` de unas 15 relaciones». Prisma 7.10 lo ejecuta como 17 `SELECT` separados en la misma conexión (el driver `pg` avisa que encolar consultas así va a dejar de funcionar en `pg@9`). Un solo `SELECT` requiere `relationJoins`, que es preview.
- La nota (§13) dice que el prototipo no se mergea. Este vive en `docs/research/`, como el de S2; si se mergea o no, lo decide el equipo.

## Límites

- Ninguna de las dos valida el contenido con Zod. En las dos haría falta al guardar, así que no cambia la comparación; en A también al leer.
- Un solo usuario y sin concurrencia: la revisión optimista se prueba con una revisión vieja, no con dos escrituras simultáneas.
- En B, si el editor reemplaza el resumen por uno con otro id, el diff choca con el índice único de `CvSummary.cvId` (crea antes de borrar). No pasa en el bench.
- En B no se escribió la lectura en v2 después de la migración. El costo se describe arriba pero no se midió.
- La copia en B lee el original y lo reinserta con `createMany`. Con `INSERT … SELECT` en SQL crudo serían menos viajes, a cambio de salir de Prisma Client.
