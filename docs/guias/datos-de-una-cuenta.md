# Datos de una cuenta

Para sumar una tabla, una consulta o un recurso que pertenece a una cuenta. Las reglas cortas están en [`back/AGENTS.md`](../../back/AGENTS.md).

Todo dato tiene dueño (§5.8). De qué cuenta es un pedido lo responde un solo lugar, `AccountResolver` (`src/account/`). En el MVP lo implementa `LocalAccountResolver`: devuelve siempre la cuenta local, la crea en el primer arranque y es el único archivo que define su id. Fuera de `account` lo usa solo el comando de datos de ejemplo (`LOCAL_ACCOUNT_ID`), que no atiende un pedido. Con login (post-MVP) cambia esa clase, y además hay que decidir qué rutas no piden cuenta: hoy el guard la resuelve en todo pedido, incluidos `/api/health/*`, que el healthcheck de Docker llama sin sesión.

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
