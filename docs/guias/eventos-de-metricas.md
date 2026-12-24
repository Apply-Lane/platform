# Eventos de las métricas

Para registrar un hecho que alimenta una métrica (§5.10 del alcance) o leer el registro.

Las cinco métricas de §5.10 salen de un solo registro: la tabla `metric_events`, del módulo `metrics`. El ticket que genera un dato para una métrica (la tabla de cuáles está en P13, #63) lo registra ahí desde el primer uso, aunque su vista llegue después. «Evento» es un nombre interno del back: no aparece en textos que ve el usuario.

Para sumar un tipo de evento:

1. **Catálogo**: un miembro nuevo de `Catalog` en `src/metrics/metric-event.ts`, con tres partes. El ejemplo es la exportación de un CV, y `back/src/cv/cv-export.service.ts` lo registra:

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

     const created = await request(app.getHttpServer()).post(`/api/base-cvs/${cvId}/exports`).send({ revision: 1 }).expect(201);

     expect(await app.get(MetricsService).list(accountId)).toEqual([
       { type: 'cv.exported', cvId, data: { exportId: created.body.id }, occurredAt: expect.any(Date) },
     ]);
   });
   ```

   Si el ticket pide que un doble clic no deje dos eventos, el test manda los dos pedidos con `Promise.all` y espera uno. `record` descarta el repetido solo si el hecho es igual. Con un id nuevo cada vez, como `exportId`, dos pedidos son dos hechos y el test falla con el ejemplo tal cual: el área tiene que resolver el doble clic antes de llamar a `record`, reutilizando la fila que ya existe sin registrar otra vez. Qué cuenta como la misma fila lo decide el ticket del área: en la exportación, la de la misma `revision` del CV y la misma versión del template. Una restricción única evita que dos pedidos simultáneos creen dos filas, y registra solo el que la creó. Llamar a `record` también con la fila repetida no alcanza: compara con el último evento, y en el medio pudo haber otro.

El registro solo se agrega: `MetricsService` registra (`record`) y lee (`list`), y nada más edita ni borra un evento. Un cambio posterior es otro evento, como un nuevo cambio de estado. `test/metrics.e2e-spec.ts` («Solo se agrega») lista los métodos del servicio: uno de lectura nuevo se suma ahí. Los eventos se quedan en la base local, y la exportación de datos (T27, #43) los lee con `list`.
