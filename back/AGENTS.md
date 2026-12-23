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

Lo que el lint no ve y se cuida a mano: toda consulta filtra por la cuenta del pedido (ver «La cuenta de cada pedido»), no recorrer relaciones de Prisma hacia tablas de otro módulo (`include`, `select` anidado, escrituras anidadas), SQL crudo solo sobre tablas propias, nada de lógica en los controladores, e imports con ruta relativa y fija (la regla no ve alias ni `import()` calculados).

## Agregar un endpoint

1. **DTOs** en `<módulo>.dto.ts`: entrada con `class-validator` y salida con `@ApiProperty`, documentados en español y con los nombres del glosario. Un campo no declarado se rechaza solo (`problem/validation.ts`).
2. **Tabla**, si hace falta: `model` en `prisma/schema.prisma` con `/// @module <módulo>`, con su `accountId` (ver «La cuenta de cada pedido»), y la migración con `docker compose up -d --wait db` y `DATABASE_URL=postgresql://applylane:applylane@localhost:5432/applylane npx prisma migrate dev --name <qué>`.
3. **Servicio**: la lógica. Si el módulo es nuevo, sumalo a `imports` de `src/app.module.ts`. Los errores se tiran como `ProblemException` con un `code` de `problem/problem-codes.ts` (sumá el tuyo ahí si no existe). Si otro módulo va a usarlo, va en `exports` del módulo y se reexporta en `index.ts`.
4. **Controlador**: `@ApiTags`, `@ApiOperation({ operationId })` y `@ApiOkResponse({ type })`. Recibe el DTO y la cuenta (`@CurrentAccount()`), llama al servicio y devuelve el DTO.
5. **Test de la API** en `test/<módulo>.e2e-spec.ts`, primero en rojo: levanta la app con `createApp()`, crea sus propios datos y comprueba lo que ve el cliente (código, cuerpo, errores). Si el recurso es de una cuenta, suma el test de aislamiento. En `test/` se puede usar `PrismaService` para preparar o limpiar; las reglas de arquitectura no aplican ahí.
6. **Contrato**: `npm run api:sync` en la raíz, que regenera `back/openapi.json` y `front/src/api/schema.d.ts`. Los dos se commitean.

Terminado cuando `npm run check` en `back/` pasa (tipos, lint y tests) y `openapi.json` y `schema.d.ts` no tienen cambios sin commitear después de `npm run api:sync`.

## La cuenta de cada pedido

Todo dato tiene dueño (§5.8). De qué cuenta es un pedido lo responde un solo lugar, `AccountResolver` (`src/account/`). En el MVP lo implementa `LocalAccountResolver`: devuelve siempre la cuenta local, la crea en el primer arranque y es el único archivo que conoce su id. Con login (post-MVP) cambia esa clase, y además hay que decidir qué rutas no piden cuenta: hoy el guard la resuelve en todo pedido, incluidos `/api/health/*`, que el healthcheck de Docker llama sin sesión.

- **Controlador**: recibe la cuenta con `@CurrentAccount() accountId: string` (de `account/index.ts`) y se la pasa al servicio. Es la única fuente de la cuenta: ningún DTO, ruta, query ni cabecera lleva un `accountId`.
- **Servicio**: `accountId` es el primer parámetro de todo método que lee o escribe datos de una cuenta, también en los servicios que se exportan a otros módulos.
- **Tabla**: columna `accountId` obligatoria, con clave foránea a `Account` e índice. Prisma pide además el lado inverso en `Account` (`things Thing[]`), que el código de otros módulos no recorre (ADR-0006, decisión 3). Qué pasa con las filas al borrar la cuenta (`onDelete`) está sin decidir: borrar la cuenta queda fuera del MVP, así que el ejemplo no lo fija y vale el de Prisma (`Restrict`).

  ```prisma
  /// @module <módulo>
  model Thing {
    id        String  @id @default(uuid()) @db.Uuid
    accountId String  @map("account_id") @db.Uuid
    account   Account @relation(fields: [accountId], references: [id])

    @@index([accountId])
    @@map("things")
  }
  ```

- **Consulta**: toda consulta filtra por `accountId`. Una fila de otra cuenta se trata igual que una que no existe: 404 `not_found`, nunca 403, para no revelar que existe. Con `{ id, accountId }` en el `where`, Prisma tira `P2025` y `ProblemFilter` lo convierte en ese 404.

  ```ts
  this.prisma.thing.create({ data: { ...data, accountId } });
  this.prisma.thing.findMany({ where: { accountId } });
  this.prisma.thing.findUniqueOrThrow({ where: { id, accountId } });
  this.prisma.thing.update({ where: { id, accountId }, data });
  this.prisma.thing.delete({ where: { id, accountId } });
  ```

- **Test de aislamiento**: todo recurso de una cuenta prueba que otra no lo ve. `startAsNewAccount()` (`test/accounts.ts`) crea una cuenta y arranca una app cuyos pedidos son todos de ella; reemplaza el `AccountResolver` con `@nestjs/testing`, así que la forma de pedir como otra cuenta existe solo en los tests. Para copiar, con la ruta y el cuerpo de tu recurso (lo mismo para listar, editar y borrar):

  ```ts
  import { startAsNewAccount, type AccountApp } from './accounts.js';

  describe('Un <recurso> de otra cuenta', () => {
    let app: INestApplication; // la cuenta local
    let other: AccountApp; // una cuenta nueva

    beforeAll(async () => {
      app = await createApp();
      await app.init();
      other = await startAsNewAccount();
    });

    afterAll(async () => {
      await other?.app.close();
      await app?.close();
    });

    it('responde 404, como si no existiera', async () => {
      const created = await request(app.getHttpServer()).post('/api/things').send(body).expect(201);

      const response = await request(other.app.getHttpServer()).get(`/api/things/${created.body.id}`).expect(404);

      expect(response.body).toMatchObject({ code: 'not_found' });
    });
  });
  ```

  El mismo patrón con la cuenta misma, que todavía no tiene recursos propios, está en `test/account.e2e-spec.ts` («Cuenta de cada pedido»).

## Eventos de las métricas

Las cinco métricas de §5.10 salen de un solo registro: la tabla `metric_events`, del módulo `metrics`. El ticket que genera un dato para una métrica (la tabla de cuáles está en P13, #63) lo registra ahí desde el primer uso, aunque su vista llegue después. «Evento» es un nombre interno del back: no aparece en textos que ve el usuario.

Para sumar un tipo de evento:

1. **Catálogo**: un miembro nuevo de `Catalog` en `src/metrics/metric-event.ts`, con tres partes. El ejemplo, para la exportación de un CV:

   ```ts
   type Catalog =
     | { type: 'example.recorded'; cvId: string; jobPostingId?: string; data: { count: number; note?: string } } // el de prueba
     | { type: 'cv.exported'; cvId: string; jobPostingId?: string; data: { exportId: string } };
   ```

   `example.recorded` es el tipo de prueba de `test/metrics.e2e-spec.ts`: ningún área lo registra y queda aunque se sumen tipos reales.

   - `type`: `<entidad>.<participio>` en inglés. La entidad es la tabla en la que vive el hecho, en snake_case (`job_posting.loaded`, `suggestion.decided`); `cv` cubre el CV base y la versión, que comparten tabla (ADR-0005). Cada `type` es un literal y aparece una sola vez en el catálogo.
   - **Referencias**: las que aplican, de `METRIC_EVENT_REFERENCES` (`cvId`, `jobPostingId`, `analysisId`, `suggestionId`, `applicationId`), con `?` si a veces no hay. Cada una es una columna uuid sin clave foránea, con el id de la fila de su tabla: `cvId` es el de la tabla `cv`, sea CV base o versión. Una referencia nueva es una columna nueva: se suma a esa lista y a `prisma/schema.prisma`, con su migración.
   - `data`: lo que la métrica necesita y no sale de las referencias, como tipo literal con valores JSON. Ids, estados, fechas y conteos; el contenido (texto del CV o de la oferta) queda en su tabla. Sin dato propio: `data: Record<string, never>`.

   Lo que no tiene esa forma no compila, y tampoco un `type` que no es literal ni dos miembros con el mismo `type`. Un tipo que ya se registró conserva su forma, porque los eventos guardados no se migran: un dato nuevo entra como opcional, o es otro tipo.

2. **Registrar**: el módulo del área importa `MetricsModule` (de `metrics/index.ts`) y su servicio llama a `record` con la cuenta del pedido, después de guardar el hecho y fuera de su transacción:

   ```ts
   await this.metrics.record(accountId, { type: 'cv.exported', cvId, data: { exportId } });
   ```

   `record` abre su propia transacción y no puede entrar en la del área: llamarlo adentro dejaría un evento sin hecho si el área revierte. Si `record` falla, el error sube y el pedido falla, con el hecho ya guardado y sin su evento; si eso alcanza o hace falta otra cosa está abierto (ver el PR de P13).

   `record` pone la hora (`occurredAt`). Una fecha del dominio, como la de postulación que carga el usuario, va en `data`. Si el último evento de la cuenta con el mismo `type` y las mismas referencias tiene el mismo `data`, `record` no guarda otro, aunque los dos lleguen a la vez: así un doble clic deja uno solo. Cuando repetir el hecho cuenta para la métrica, lo que distingue cada vez va en `data` (en el ejemplo, `exportId`).

3. **Probar**, en el test de la API del área: arrancar con `startAsNewAccount()`, cuya lista de eventos empieza vacía, hacer el pedido y leer el registro con `MetricsService.list`:

   ```ts
   import { MetricsService } from '../src/metrics/index.js';
   import { startAsNewAccount, type AccountApp } from './accounts.js';

   it('exportar registra el evento de la métrica 1', async () => {
     const { app, accountId } = account; // account = await startAsNewAccount() en el beforeEach
     const cvId = await createCv(app); // preparar por la API

     const created = await request(app.getHttpServer()).post(`/api/cvs/${cvId}/exports`).expect(201);

     expect(await app.get(MetricsService).list(accountId)).toEqual([
       { type: 'cv.exported', cvId, data: { exportId: created.body.id }, occurredAt: expect.any(Date) },
     ]);
   });
   ```

   Si el ticket pide que un doble clic no deje dos eventos, el test manda los dos pedidos con `Promise.all` y espera uno. `record` descarta el repetido solo si el hecho es igual. Con un id nuevo cada vez, como `exportId`, dos pedidos son dos hechos y el test falla con el ejemplo tal cual: el área tiene que resolver el doble clic antes de llamar a `record`, reutilizando la fila que ya existe y devolviéndola sin registrar otra vez. Qué cuenta como la misma fila lo decide el ticket del área (en la exportación podría ser la última de la versión con la misma `revision`). Para que dos pedidos simultáneos no creen dos filas, esa comprobación y la escritura van en una transacción con un lock o una restricción única del área.

El registro solo se agrega: `MetricsService` registra (`record`) y lee (`list`), y nada más edita ni borra un evento. Un cambio posterior es otro evento, como un nuevo cambio de estado. `test/metrics.e2e-spec.ts` («Solo se agrega») lista los métodos del servicio: uno de lectura nuevo se suma ahí. Los eventos se quedan en la base local, y la exportación de datos (T27, #43) los lee con `list`.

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
