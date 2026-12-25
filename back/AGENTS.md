# back/: Nest + Prisma

Todo el dominio de Apply Lane vive acá (ADR-0004). Cómo se organiza y por qué, y qué es de cada módulo: [ADR-0006](../docs/adr/0006-modulos-del-back.md).

Guías, para leer solo cuando toca:

- [Datos de una cuenta](../docs/guias/datos-de-una-cuenta.md): antes de sumar una tabla, una consulta o un recurso que pertenece a una cuenta. Trae el modelo, las consultas y el test de aislamiento para copiar.
- [Eventos de las métricas](../docs/guias/eventos-de-metricas.md): antes de registrar un hecho que alimenta una métrica.
- [Sumar una sección al CV](../docs/guias/secciones-del-cv.md): antes de tocar el template del CV (`src/cv/template/`).

## Módulos

Un módulo es una carpeta de primer nivel de `src/`, con el nombre en inglés de su entidad del glosario. El ticket que necesita uno nuevo lo crea con su `index.ts` y lo suma a `imports` de `src/app.module.ts`; sin eso, sus rutas dan 404.

```text
src/<módulo>/
├── index.ts               interfaz: la clase del módulo, los servicios exportados y sus tipos
├── <módulo>.module.ts     @Module: controllers, providers y exports
├── <módulo>.controller.ts fino: DTO validado → servicio → DTO de respuesta
├── <módulo>.service.ts    la lógica; el único que usa las tablas del módulo
└── <módulo>.dto.ts        DTOs de la API, con @ApiProperty y class-validator
```

El lint verifica:

- **`module-boundaries`**: desde afuera de un módulo se importa solo su `index.ts`. Si falta algo, se exporta desde ahí.
- **`table-owner`**: cada `model` lleva `/// @module <carpeta>` y solo ese módulo usa su tabla. Para datos de otro módulo se llama a su servicio.
- **`config-access`**: solo `src/config/` lee `process.env`; el resto recibe `AppConfig` en el constructor.
- Dos módulos no se importan entre sí: `forwardRef` está prohibido.

El lint no ve, y se cuida a mano:

- Toda consulta filtra por `accountId`, que llega solo por `@CurrentAccount()` y es el primer parámetro del servicio. Una fila de otra cuenta responde 404, nunca 403.
- Las relaciones de Prisma hacia tablas de otro módulo no se recorren (`include`, `select` o escrituras anidadas), y el SQL crudo toca solo tablas propias.
- Los imports van con ruta relativa y fija.

## Agregar un endpoint

1. **DTOs**: entrada con `class-validator` y salida con `@ApiProperty`, documentados en español y con los nombres del glosario. Un texto obligatorio va con `requiredText`, el `:id` de la ruta con `IdParam` (los dos en `src/validation`) y un idioma con `LANGUAGE_PROPERTY` (`src/language`).
2. **Tabla**, si hace falta, con su `accountId`. La migración: `docker compose up -d --wait db` y `DATABASE_URL=postgresql://applylane:applylane@localhost:5432/applylane npx prisma migrate dev --name <qué>`.
3. **Servicio**: la lógica. Los errores se tiran como `ProblemException` con un `code` de `problem/problem-codes.ts`.
4. **Controlador**: `@ApiTags`, `@ApiOperation({ operationId })` y `@ApiOkResponse({ type })`, sin lógica.
5. **Test de la API** en `test/<módulo>.e2e-spec.ts`, primero en rojo: arranca con `createApp()`, crea sus datos y comprueba lo que ve el cliente. Si el recurso es de una cuenta, suma el test de aislamiento.
6. **Contrato**: `npm run api:sync` en la raíz. Se commitean `back/openapi.json` y `front/src/api/schema.d.ts`.

Terminado cuando `npm run check` pasa en `back/` y `npm run api:sync` no deja cambios sin commitear.

## Template del CV

Todo cambio en lo que se ve en el papel de un CV que ya existe sube `CV_TEMPLATE_VERSION` (`src/cv/template/cv-template.ts`), porque cada exportación guarda con cuál se hizo (ADR-0007, decisión 5).

Qué elementos salen en el papel lo decide una sola regla, `src/cv/printed-content.ts`: el template imprime esos y el análisis revisa esos. Un campo o una sección nueva se suma ahí, y `test/analysis-paper.spec.ts` compara los dos con CVs al azar.

Exportar dos veces la misma `revision` con el mismo template devuelve la misma exportación (`cv-export.service.ts`). Por eso todo cambio que se ve en el papel sube la `revision`, también uno que no sea del contenido, como el idioma.

Borrar un CV base (`CvRepository.deleteBase`) borra lo que cuelga de él en `cv`. Una tabla de otro módulo que apunta a un CV resuelve su parte en `schema.prisma`, con el `onDelete` de su relación, y `cv` no la conoce.

`src/cv/template/paper-tokens.ts` se genera desde `docs/design/mocks/tokens.css` con `npm run tokens:sync` y se commitea. La CI falla si difieren.

## Datos de ejemplo

`npm run db:seed` (raíz) carga los de `src/sample-data/`. El ticket que agrega una entidad suma los suyos: un archivo con los datos y su `SampleSet` en `sample-data.service.ts`, sobre el servicio del módulo (`list`, `find`, `create` con `id` y `deleteIfUnchanged`).

- El id sale de la clave de cada ejemplo, y por él se reconoce qué cargó el comando: una clave no se renombra ni se reutiliza.
- Un ejemplo del que cuelga algo del usuario (una exportación, una versión, una postulación) se conserva y se avisa, también con `--discard-edits`: `deleteIfUnchanged` no lo borra. Una relación nueva se suma ahí, como la de las exportaciones en `cv.repository.ts`. Un análisis no cuenta (provisorio, T12, #28): se calcula de nuevo con un clic y se borra con su CV o su oferta. Por lo mismo, no hay análisis de ejemplo.
- Cargar un ejemplo no registra eventos de las métricas: no es un hecho del usuario, y el registro no se puede borrar. Si hacen falta métricas de ejemplo (#37, #38), lo decide el equipo.

## Configuración y logs

- **Quién puede llamar a la API** (`src/request-guard.ts`): solo JSON, desde el mismo origen o sin navegador, y con un `Host` conocido. Un contenedor nuevo que le hable al back por otro nombre, o una ruta que reciba archivos, se suma ahí.
- **Variable de entorno nueva**: en `src/config/config.ts` (esquema y `AppConfig`), `compose.yaml` y `.env.example`. `ANTHROPIC_API_URL`, `OPENAI_AUTH_URL` y `OPENAI_API_URL` quedan afuera de los dos a propósito: solo las cambian los tests.
- **Logs**: `new Logger('Contexto')`, con los datos como parámetro: `this.logger.log('Análisis terminado', { analysisId, durationMs })`.
- **Se loguean ids, conteos, duraciones y resultados, nunca contenido**: ni cuerpos de pedidos, ni texto de un CV o una oferta, ni API keys (§5.8). El nombre de una credencial nueva se suma a la lista de `src/logging/json-logger.ts`.

## Servicios externos

El LLM y el contenedor `pdf` se usan a través de una clase abstracta que es el token de Nest, con una implementación real y otra falsa en memoria. Los tests usan la falsa; la de `pdf` se elige con `PDF_URL=fake`. La única excepción es la CI del template, que exporta con el `pdf` real en el job «Stack de producción» (ADR-0007, actualización del 2026-12-24).

### Usar el LLM

El módulo que lo necesita importa `LlmModule` y pide `LlmClient` en el constructor (ADR-0008). Nunca conoce al proveedor.

- `generate({ accountId, task, instructions, input, output, maxOutputTokens, effort })` devuelve el valor ya validado. El esquema y su `parse` son del módulo que llama. `parse` tira un `LlmValidationError` con un mensaje que diga qué campo está mal: el modelo lo recibe en el reintento. Cualquier otro error de `parse` es una falla del código y se propaga.
- Todo error es un `LlmError`. Si nadie lo atrapa, responde el problema `llm_<code>`, que el front ya sabe mostrar; sin configurar es `llm_not_configured`.
- `timeoutMs` y `signal` son opcionales. Un pedido que alguien espera lleva `timeoutMs`: sin él, puede tardar lo que pida el proveedor antes de reintentar.
- **Un dato nuevo que sale hacia el proveedor** suma su línea en `front/src/llm/llm-privacy.tsx`, en el mismo PR: la pantalla dice solo lo que ya se envía. Hoy son la credencial y el texto de la oferta.
- **Lo que contesta el modelo se comprueba en `parse`**, no solo en el prompt. El texto que escribió otra persona va en `input`, en un bloque que no puede cerrar, y nunca en `instructions`. `src/job-posting/job-posting.extractor.ts` es el ejemplo: el modelo copia fragmentos y el código descarta los que no están en la oferta.
- **Un pedido que alguien espera se cancela si se va**: `@ClientSignal()` (`src/client-signal/`) da el `signal`.
- **La sesión de ChatGPT** es de `src/llm/chatgpt/` (ADR-0008, actualización del 2026-12-24). Para usar el plan, el token de acceso se pide siempre a `ChatGptSessions`, que lo renueva. Fuera de esa carpeta, `LlmSettingsService` recibe la sesión que se cerró al guardar una API key, solo para darla de baja. Ningún otro código tiene los tokens, y nadie los loguea. `test/fake-openai.ts` contesta como OpenAI y rechaza lo que OpenAI rechazaría.
- En los tests: `startAsNewAccount(undefined, undefined, { llm: new FakeLlmClient().reply('<task>', valor) })`. `test/llm-client.e2e-spec.ts` tiene el ejemplo.

## Tests

- De la API contra PostgreSQL real, uno por comportamiento visible. `src/**/*.spec.ts` es solo para lógica pura.
- Para cambiar el entorno: `vi.stubEnv` antes de `createApp()`, o `createApp` con una configuración de `loadConfig({...})`.
- Una regla de `eslint/architecture.js` se prueba en `test/architecture.spec.ts`: cambian juntas.
