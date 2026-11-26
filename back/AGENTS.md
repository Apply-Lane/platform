# back/: Nest + Prisma

Todo el dominio de Apply Lane vive acá (ADR-0004). Cómo se organiza y por qué: [ADR-0006](../docs/adr/0006-modulos-del-back.md). Este archivo es la versión para trabajar.

## Módulos

Un módulo es una carpeta de primer nivel de `src/`, con el nombre en inglés de su entidad del glosario (`llm`, `pdf` y `metrics` son técnicos). Los del dominio son `account`, `cv`, `job-posting`, `analysis`, `suggestion`, `application`, `llm`, `pdf` y `metrics`, más los de plataforma: `prisma`, `problem`, `config` (la configuración validada), `logging` (los logs) y `health` (los endpoints de salud). Qué es de cada uno: la tabla de la decisión 1 del ADR. Un ticket que necesita un módulo nuevo lo crea con su `index.ts` y lo suma a `imports` de `src/app.module.ts` (si no, sus rutas dan 404); no se crean módulos vacíos.

```text
src/<módulo>/
├── index.ts               interfaz: la clase del módulo, los servicios exportados y sus tipos
├── <módulo>.module.ts     @Module: controllers, providers y exports
├── <módulo>.controller.ts fino: DTO validado → servicio → DTO de respuesta
├── <módulo>.service.ts    la lógica; el único que usa las tablas del módulo
└── <módulo>.dto.ts        DTOs de la API, con @ApiProperty y class-validator
```

Las reglas que fallan el lint (`npm run lint`):

- **`apply-lane/module-boundaries`**: desde afuera de un módulo, incluidos `app.ts` y los demás archivos sueltos en `src/`, se importa solo `src/<módulo>/index.ts`, y un módulo no importa esos archivos sueltos. Si falta algo, se exporta desde ese `index.ts`. El cliente que genera Prisma (`src/generated`) es interno de `prisma`: se reexporta desde `prisma/index.ts`.
- **`apply-lane/table-owner`**: cada `model` y `view` de `prisma/schema.prisma` lleva `/// @module <carpeta>`, y solo ese módulo usa su delegado (`prisma.cv`, `tx.cv`). Un controlador no usa ninguno. Para datos de otro módulo, se llama al servicio que ese módulo exporta.
- **`apply-lane/config-access`**: solo `src/config/` lee el entorno (`process.env`). El resto recibe `AppConfig` ya validada en el constructor. Fuera de `src/` lo leen solo `prisma.config.ts` (la CLI de Prisma, otro proceso) y los tests, que arman el entorno de la app.
- **`forwardRef`** de `@nestjs/common` está prohibido: dos módulos no se importan entre sí.

Lo que el lint no ve y se cuida a mano: no recorrer relaciones de Prisma hacia tablas de otro módulo (`include`, `select` anidado, escrituras anidadas), SQL crudo solo sobre tablas propias, nada de lógica en los controladores, e imports con ruta relativa y fija (la regla no ve alias ni `import()` calculados).

## Agregar un endpoint

1. **DTOs** en `<módulo>.dto.ts`: entrada con `class-validator` y salida con `@ApiProperty`, documentados en español y con los nombres del glosario. Un campo no declarado se rechaza solo (`problem/validation.ts`).
2. **Tabla**, si hace falta: `model` en `prisma/schema.prisma` con `/// @module <módulo>`, con su `accountId` (todo dato tiene dueño, §5.8), y la migración con `docker compose up -d --wait db` y `DATABASE_URL=postgresql://applylane:applylane@localhost:5432/applylane npx prisma migrate dev --name <qué>`.
3. **Servicio**: la lógica. Si el módulo es nuevo, sumalo a `imports` de `src/app.module.ts`. Los errores se tiran como `ProblemException` con un `code` de `problem/problem-codes.ts` (sumá el tuyo ahí si no existe). Si otro módulo va a usarlo, va en `exports` del módulo y se reexporta en `index.ts`.
4. **Controlador**: `@ApiTags`, `@ApiOperation({ operationId })` y `@ApiOkResponse({ type })`. Recibe el DTO, llama al servicio y devuelve el DTO.
5. **Test de la API** en `test/<módulo>.e2e-spec.ts`, primero en rojo: levanta la app con `createApp()`, crea sus propios datos y comprueba lo que ve el cliente (código, cuerpo, errores). En `test/` se puede usar `PrismaService` para preparar o limpiar; las reglas de arquitectura no aplican ahí.
6. **Contrato**: `npm run api:sync` en la raíz, que regenera `back/openapi.json` y `front/src/api/schema.d.ts`. Los dos se commitean.

Terminado cuando `npm run check` en `back/` pasa (tipos, lint y tests) y `openapi.json` y `schema.d.ts` no tienen cambios sin commitear después de `npm run api:sync`.

## Configuración, logs y salud

- **Una variable nueva** va en el esquema de `src/config/config.ts` (nombre, descripción, cómo se valida y, si no es obligatoria, su valor por defecto), en `AppConfig`, en `compose.yaml` y en `.env.example`. Si falta o es inválida, el back no arranca y el error la nombra.
- **Logs**: `new Logger('Contexto')` de `@nestjs/common`, con los datos como parámetro estructurado: `this.logger.log('Análisis terminado', { analysisId, durationMs })`. Salen en JSON por stdout, con el `requestId` del pedido en curso. El nivel lo fija `LOG_LEVEL`.
- **Nunca se loguea contenido**: ni cuerpos de pedidos o respuestas, ni texto de un CV o de una oferta, ni API keys (§5.8). Se loguean ids, conteos, duraciones y resultados. Los campos con nombre de credencial (`apiKey`, `token`, `password`…, lista en `src/logging/json-logger.ts`) se tapan igual, como red de seguridad; un nombre nuevo se suma a esa lista.
- **Errores inesperados**: los registra `ProblemFilter` con su traza; la respuesta sale como `internal_error`, sin detalles.
- **Salud**: `GET /api/health/live` (el proceso atiende) y `GET /api/health/ready` (además llega a la base; si no, 503). Quedan fuera del `openapi.json`: no son API de producto.

## Servicios externos

El LLM y el contenedor `pdf` se usan a través de una clase abstracta del back que sirve de token de Nest, con una implementación real y otra falsa en memoria. Los tests usan la falsa, y nunca llaman a la red ni al contenedor. Decisión 5 del ADR. La única excepción es la CI del template, que exporta con el contenedor `pdf` real en un job propio, fuera de `npm run check` (ADR-0007, decisión 10).

## Tests

- Por defecto, tests de la API contra PostgreSQL real (`applylane_test`, o `TEST_DATABASE_URL`), uno por comportamiento visible.
- Los tests corren con `LOG_LEVEL=warn` (`vitest.config.ts`). Un test que cambia el entorno usa `vi.stubEnv` antes de `createApp()`, o le pasa a `createApp` una configuración armada con `loadConfig({...})`.
- `src/**/*.spec.ts` solo para lógica pura.
- Las reglas de lint se prueban en `test/architecture.spec.ts` contra `test/architecture/fixture/`. Si cambia una regla en `eslint/architecture.js`, cambia ese test.
