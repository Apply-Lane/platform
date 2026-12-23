---
status: accepted
date: 2026-11-22
---

# El back se organiza en un módulo por área del dominio, cada uno con una interfaz y dueño de sus tablas

El back va a crecer de un módulo (`account`) a nueve en los próximos tickets, y T03 (#19) iba a fijar el patrón por imitación. Decidimos las reglas antes, para que cada ticket sume código en el lugar correcto sin decidirlo de nuevo, y para que cambiar un área no obligue a tocar las demás. Dos de las reglas las verifica el lint (`apply-lane/module-boundaries` y `apply-lane/table-owner`, en `back/eslint/architecture.js`). Cómo seguirlas al escribir código: [`back/AGENTS.md`](../../back/AGENTS.md).

## Decisiones

### 1. Un módulo de Nest por área del dominio

Cada módulo vive en una carpeta de primer nivel de `back/src/`. Los del dominio llevan el nombre en inglés de su entidad en el [glosario](../../GLOSSARY.md), en kebab-case. `llm`, `pdf` y `metrics` no son entidades del glosario: son piezas técnicas, con nombres en inglés.

| Módulo | Qué es suyo |
|---|---|
| `account` | Cuenta (Account) |
| `cv` | CV base (Base CV), versión de CV (CV Version) y CV enviado (Submitted CV): su contenido, su esquema y sus migraciones |
| `job-posting` | Oferta (Job Posting) |
| `analysis` | Análisis (Analysis), análisis ATS, requisitos, palabras clave y preguntas eliminatorias |
| `suggestion` | Sugerencia (Suggestion) y pregunta de la IA (Clarifying Question) |
| `application` | Postulación (Application), su estado y sus novedades (Update) |
| `llm` | Acceso al LLM que configuró el usuario (ADR-0003) |
| `pdf` | Exportación a PDF a través del contenedor `pdf` (ADR-0004, S2) |
| `metrics` | Registro de eventos y cálculo de las métricas de §5.10 |

Además hay dos módulos de plataforma, que siguen las mismas reglas: `prisma` (la conexión a la base; el cliente generado en `src/generated` es interno suyo) y `problem` (la forma única de los errores). Los archivos sueltos en `src/` (`app.ts`, `app.module.ts`, `main.ts`, `openapi*.ts`) son la raíz de composición: arman la app y también entran a los módulos por su interfaz.

Cada ticket crea el módulo que necesita. No se crean módulos vacíos por adelantado.

**CV base, versión y CV enviado van juntos en `cv`.** Los tres comparten el contenido del CV: su esquema, la validación y las migraciones de esquema (nota de S1). Si el CV enviado viviera en `application`, ese módulo tendría que conocer el esquema del contenido y sus migraciones. Por eso `cv` exporta operaciones como «congelar esta versión como CV enviado» y «leer un CV enviado», y `application` guarda solo el id. Que el CV enviado pertenezca a la postulación (ADR-0002) es una regla de ciclo de vida que `cv` hace cumplir: no expone ninguna operación que lo modifique. Cómo se guarda el contenido (documento JSON o tablas: lo decide S1, #7, en el [ADR-0005](0005-cv-como-documento.md)) queda adentro de `cv`, y no cambia nada fuera de ese módulo.

*Descartado: separar el CV enviado en `application`* (reparte el conocimiento del esquema del CV en dos módulos). *Descartado: un módulo por entidad del glosario* (Requisito, Palabra clave, Novedad…): serían módulos sin comportamiento propio que solo reenvían llamadas.

### 2. La interfaz de un módulo es su `index.ts`

Desde afuera de un módulo, incluida la raíz de composición, solo se importa `src/<módulo>/index.ts`. Ese archivo exporta:

- la clase del módulo de Nest;
- los servicios que el módulo pone en `exports`;
- los tipos que esos servicios reciben o devuelven.

Todo lo demás (controladores, DTOs de la API, servicios internos, helpers) es interno y se puede cambiar sin avisar a nadie. La interfaz de `prisma` incluye además el namespace `Prisma` del cliente generado, que da los tipos de las consultas y los errores. Un módulo tampoco importa la raíz de composición: es la raíz la que arma los módulos. Lo verifica `apply-lane/module-boundaries`.

*Descartado: importar cualquier archivo de cualquier módulo* (es lo que pasaría por defecto, y cada importación cruzada se vuelve una dependencia que nadie ve). *Descartado: un paquete npm o un workspace por módulo* (el ADR-0004 sacó los paquetes compartidos; una carpeta con un `index.ts` alcanza y el lint lo controla).

### 3. Cada módulo es dueño de sus tablas

Cada `model` y cada `view` de `prisma/schema.prisma` declara su módulo dueño con `/// @module <carpeta>`. Solo el código de ese módulo usa su delegado de Prisma (`prisma.account`, `tx.account`). Otro módulo que necesite esos datos le pide lo que necesita al servicio que el dueño exporta. Lo verifica `apply-lane/table-owner`, que reconoce el cliente de Prisma por su tipo y no por el nombre de la variable, y que además falla si una tabla no tiene dueño.

Entre módulos se referencia por id. Para tener la clave foránea en la base, una relación de Prisma puede cruzar módulos, pero el código no la recorre: nada de `include`, `select` anidado ni escrituras anidadas hacia tablas de otro módulo. El lint no lo detecta y queda para la revisión. Lo mismo vale para el SQL crudo (`$queryRaw`, TypedSQL): solo sobre las tablas del módulo que lo escribe.

*Descartado: que cualquier módulo lea cualquier tabla* (es más rápido al principio, pero cada consulta cruzada ata el esquema de un módulo al código de otro, y cambiar una tabla obliga a buscar quién la usa). *Descartado: un esquema de PostgreSQL por módulo* (Prisma lo soporta con `multiSchema`, pero suma migraciones y configuración por algo que el lint ya garantiza en el MVP).

### 4. Controladores finos

Un controlador recibe el DTO validado, llama a un servicio de su módulo y devuelve el DTO de respuesta. No tiene lógica, no toca tablas y no arma errores a mano: tira `ProblemException` o deja que la tire el servicio. La lógica vive en los servicios, que se prueban a través de la API. `apply-lane/table-owner` falla si un controlador usa un delegado de Prisma, aunque sea de su propio módulo; el resto queda para la revisión.

*Descartado: lógica en los controladores* (mezcla HTTP con reglas del dominio, y otro módulo no puede reutilizar esa lógica sin pasar por HTTP).

### 5. Los servicios externos van detrás de una interfaz del back, con una implementación falsa

El LLM (ADR-0003) y el contenedor `pdf` (ADR-0004) son servicios externos al proceso. Cada uno se usa a través de una clase abstracta del back (por ejemplo, `LlmClient`), que también sirve de token de inyección de Nest. Esa clase tiene al menos dos implementaciones:

- la real (Claude, OpenAI u Ollama; el contenedor `pdf`);
- una falsa, determinística y en memoria, que usan los tests.

Cuál se usa se elige por configuración al armar el módulo. El resto del back depende solo de la clase abstracta. Las crean T10 (#26) y T08 (#24).

PostgreSQL **no** va detrás de una interfaz propia: los tests usan una base real, que corre local y rápido. Un repositorio genérico sobre Prisma sería una interfaz con una sola implementación.

*Descartado: llamar al SDK o al contenedor directo desde los servicios* (los tests dependerían de la red, de una API key o de un contenedor de 265 MB, y cambiar de proveedor tocaría cada servicio).

### 6. Sin dependencias circulares entre módulos

Si `a` importa a `b`, `b` no importa a `a`, ni directa ni indirectamente. `forwardRef` está prohibido por el lint (`no-restricted-imports`). Sin él, Nest no arranca con módulos que se importan en círculo, y lo detecta cualquier test que levante la app. Cuando dos módulos se necesitan mutuamente, es señal de que uno hace trabajo del otro, o de que falta un tercero que los orqueste: por ejemplo, `suggestion` usa a `cv` y a `llm`, y ninguno de los dos usa a `suggestion`.

*Descartado: permitir `forwardRef`* (resuelve el síntoma en Nest y deja el acoplamiento).

### 7. Cómo se prueba

- **Tests de la API** (`back/test/*.e2e-spec.ts`): levantan la app con `createApp()` y le hablan por HTTP, contra un PostgreSQL real (la base `applylane_test`). Prueban comportamiento visible: códigos, cuerpos, el contrato de OpenAPI. Es el tipo de test por defecto de cada ticket.
- **Datos propios por test.** Cada test crea lo que necesita y no depende del orden ni de lo que dejó otro. Se prepara por la API cuando se puede. Acceder a la base directo (con `PrismaService`) se permite solo en los tests, para preparar o limpiar, y las reglas de arquitectura no se aplican a `back/test/`.
- **Tests unitarios** (`src/**/*.spec.ts`), solo para lógica pura que no pasa por la base ni por HTTP, como la migración de un esquema o el cálculo de una métrica.
- **Servicios externos**, con su implementación falsa (decisión 5). Ningún test llama a un LLM real ni al contenedor `pdf`.

*Descartado: mockear Prisma* (los tests pasarían con consultas que la base real rechaza, y PostgreSQL ya corre en Docker y en la CI).

### Lo que no se adopta

Repositorios genéricos, bus de eventos, CQRS y capas hexagonales por módulo: el MVP no los necesita. El servicio exportado del dueño ya es la costura entre módulos. Si alguno hace falta, se decide en otro ADR.

## Consecuencias

- Agregar un endpoint tiene un camino fijo: DTO, servicio, controlador, test de la API y `npm run api:sync`. Está en `back/AGENTS.md`.
- Cada tabla nueva lleva `/// @module`, o el lint falla en cuanto alguien la toca.
- `npm run lint` usa los tipos de TypeScript en `src/`, y tarda unos segundos más.
- Lo que el lint no ve queda para la revisión del PR:
  - recorrer relaciones de Prisma hacia otro módulo;
  - SQL crudo sobre tablas ajenas;
  - lógica en un controlador;
  - `import()` con una ruta calculada;
  - un delegado de Prisma que llega ya tipado (`Prisma.AccountDelegate`) en lugar del cliente.
- Si algún día se agregan alias de `paths` en el tsconfig (`@/cv/…`), `apply-lane/module-boundaries` tiene que aprender a resolverlos: hoy solo mira imports relativos.
- Las reglas se prueban solas: `back/test/architecture.spec.ts` corre el lint sobre un back de juguete con violaciones a propósito.

## Actualización (2026-11-23): el template, las exportaciones y la CI del template

Al cerrar S2 ([ADR-0007](0007-pdf-y-vista-previa.md)). Donde este ADR dice otra cosa, manda esta actualización.

- **`cv` es dueño del template y de las exportaciones** (`cv_export`, ADR-0005). **`pdf` solo convierte HTML en PDF:** no conoce el CV, sus tipos ni sus tablas. Así `cv` usa a `pdf` y `pdf` no usa a `cv` (decisión 6).
- **La CI del template es la única excepción a la decisión 7.** Exporta con el contenedor `pdf` real, en un job propio que no es parte de `npm run check`. Los tests del back siguen usando la implementación falsa.

## Actualización (2026-12-23): el proveedor de LLM se elige en cada llamada

Propuesta en el [ADR-0008](0008-interfaz-del-llm.md) (S5). Rige cuando el equipo acepte ese ADR; desde entonces, donde la decisión 5 dice otra cosa, manda esta actualización.

- **`LlmClient` tiene una sola implementación real,** que elige el adaptador (Claude, OpenAI u Ollama) en cada llamada, según la configuración de la cuenta del pedido. Los proveedores son adaptadores internos de `llm`, no implementaciones de `LlmClient`.
- **Al armar el módulo solo se elige entre la real y la falsa.** Para el contenedor `pdf` no cambia nada.
