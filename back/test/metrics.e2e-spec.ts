import { randomUUID } from 'node:crypto';
import { MetricsService, type MetricEvent } from '../src/metrics/index.js';
import type { Checked } from '../src/metrics/metric-event.js';
import type { PrismaService } from '../src/prisma/index.js';
import { startAsNewAccount, type AccountApp } from './accounts.js';

// Cada test registra con una cuenta nueva, así su lista de eventos arranca vacía.
describe('Registro de eventos de las métricas', () => {
  let account: AccountApp;
  let metrics: MetricsService;

  beforeEach(async () => {
    account = await startAsNewAccount();
    metrics = account.app.get(MetricsService);
  });

  afterEach(async () => {
    await account?.app.close();
  });

  /** Un evento de ejemplo sobre un CV propio. */
  function example(count = 1, cvId = randomUUID()): MetricEvent {
    return { type: 'example.recorded', cvId, data: { count } };
  }

  it('guarda el evento con la cuenta y la fecha en que ocurrió', async () => {
    const cvId = randomUUID();
    const before = Date.now();

    await metrics.record(account.accountId, { type: 'example.recorded', cvId, data: { count: 1 } });

    const events = await metrics.list(account.accountId);
    expect(events).toEqual([{ type: 'example.recorded', cvId, data: { count: 1 }, occurredAt: expect.any(Date) }]);
    // La hora la pone la base: un segundo de margen por si su reloj y el de Node no coinciden.
    expect(events[0].occurredAt.getTime()).toBeGreaterThanOrEqual(before - 1_000);
    expect(events[0].occurredAt.getTime()).toBeLessThanOrEqual(Date.now() + 1_000);
  });

  it('el mismo hecho dos veces seguidas deja un solo evento', async () => {
    const event = example();

    await metrics.record(account.accountId, event);
    await metrics.record(account.accountId, event);

    expect(await metrics.list(account.accountId)).toEqual([expect.objectContaining(event)]);
  });

  it('el mismo hecho registrado a la vez, como en un doble clic, deja un solo evento', async () => {
    const event = example();
    // Abre varias conexiones antes. Si no, el primer registro termina mientras los demás esperan la suya,
    // y no llegan a competir.
    await Promise.all(Array.from({ length: 5 }, () => metrics.list(account.accountId)));

    await Promise.all(Array.from({ length: 5 }, () => metrics.record(account.accountId, event)));

    expect(await metrics.list(account.accountId)).toEqual([expect.objectContaining(event)]);
  });

  it('el mismo hecho con otro en el medio se guarda las dos veces', async () => {
    const cvId = randomUUID();

    await metrics.record(account.accountId, example(1, cvId));
    await metrics.record(account.accountId, example(2, cvId));
    await metrics.record(account.accountId, example(1, cvId));

    const events = await metrics.list(account.accountId);
    expect(events.map((event) => event.data)).toEqual([{ count: 1 }, { count: 2 }, { count: 1 }]);
  });

  it('un dato opcional en undefined es el mismo hecho que sin él', async () => {
    const cvId = randomUUID();

    await metrics.record(account.accountId, { type: 'example.recorded', cvId, data: { count: 1 } });
    await metrics.record(account.accountId, { type: 'example.recorded', cvId, data: { count: 1, note: undefined } });

    expect(await metrics.list(account.accountId)).toHaveLength(1);
  });

  it('con otras referencias es otro hecho', async () => {
    const cvId = randomUUID();
    const jobPostingId = randomUUID();

    await metrics.record(account.accountId, example(1, cvId));
    await metrics.record(account.accountId, example(1, randomUUID()));
    await metrics.record(account.accountId, { type: 'example.recorded', cvId, jobPostingId, data: { count: 1 } });

    const events = await metrics.list(account.accountId);
    expect(events).toHaveLength(3);
    expect(events[2]).toEqual({
      type: 'example.recorded',
      cvId,
      jobPostingId,
      data: { count: 1 },
      occurredAt: expect.any(Date),
    });
  });
});

describe('Eventos de otra cuenta', () => {
  let account: AccountApp;
  let other: AccountApp;

  beforeAll(async () => {
    account = await startAsNewAccount();
    other = await startAsNewAccount();
  });

  afterAll(async () => {
    await other?.app.close();
    await account?.app.close();
  });

  it('una cuenta no ve los eventos que registró otra', async () => {
    const event: MetricEvent = { type: 'example.recorded', cvId: randomUUID(), data: { count: 1 } };
    await account.app.get(MetricsService).record(account.accountId, event);

    const ofOther = await other.app.get(MetricsService).list(other.accountId);

    expect(ofOther).toEqual([]);
    expect(await account.app.get(MetricsService).list(account.accountId)).toEqual([expect.objectContaining(event)]);
  });

  it('el mismo hecho en dos cuentas queda una vez en cada una', async () => {
    const event: MetricEvent = { type: 'example.recorded', cvId: randomUUID(), data: { count: 1 } };

    await account.app.get(MetricsService).record(account.accountId, event);
    await other.app.get(MetricsService).record(other.accountId, event);

    expect(await other.app.get(MetricsService).list(other.accountId)).toEqual([expect.objectContaining(event)]);
  });
});

describe('Catálogo de tipos de evento', () => {
  // Lo comprueba el compilador (`npm run typecheck`): si una de estas líneas compilara, el
  // `@ts-expect-error` que no se usa rompe el chequeo de tipos.
  it('un tipo que no está en el catálogo, o un evento sin su referencia o con otro dato, no compila', () => {
    type Recordable = Parameters<MetricsService['record']>[1];
    const cvId = randomUUID();

    // @ts-expect-error: 'example.unknown' no está en el catálogo.
    const unknownType: Recordable = { type: 'example.unknown', cvId, data: { count: 1 } };
    // @ts-expect-error: al evento de ejemplo le falta su referencia cvId.
    const missingReference: Recordable = { type: 'example.recorded', data: { count: 1 } };
    // @ts-expect-error: el dato del evento de ejemplo es { count: number }.
    const otherData: Recordable = { type: 'example.recorded', cvId, data: { count: 'uno' } };

    expect([unknownType, missingReference, otherData]).toHaveLength(3);
  });

  it('un catálogo con un type que no es literal, o con dos formas para el mismo type, no deja registrar nada', () => {
    type Valid = Checked<{ type: 'example.valid'; data: { count: number } }>;
    type Open = Checked<{ type: string; data: { count: number } }>;
    type Prefixed = Checked<{ type: `example.${string}`; data: { count: number } }>;
    type Repeated = Checked<
      | { type: 'example.valid'; data: { count: number } }
      | { type: 'example.valid'; cvId: string; data: { note: string } }
    >;

    const valid: Valid = { type: 'example.valid', data: { count: 1 } };
    // @ts-expect-error: con un type string, record aceptaría cualquier tipo.
    const open: Open = { type: 'example.valid', data: { count: 1 } };
    // @ts-expect-error: un type con un string adentro tampoco es un literal.
    const prefixed: Prefixed = { type: 'example.valid', data: { count: 1 } };
    // @ts-expect-error: un tipo que ya se registró conserva su forma, no suma otra.
    const repeated: Repeated = { type: 'example.valid', data: { count: 1 } };

    expect([valid, open, prefixed, repeated]).toHaveLength(4);
  });
});

describe('Solo se agrega', () => {
  // Solo el módulo metrics usa la tabla (apply-lane/table-owner) y no tiene controladores: su
  // servicio es la única forma de llegar a los eventos. Un método de lectura nuevo se suma acá;
  // uno que edite o borre un evento rompe la regla.
  it('MetricsService registra y lee, y no tiene métodos para editar ni borrar eventos', () => {
    const methods = Object.getOwnPropertyNames(MetricsService.prototype).filter((name) => name !== 'constructor');
    // Un método declarado como campo de la clase no está en el prototipo, sino en cada instancia.
    const fields = Object.entries(new MetricsService({} as PrismaService)).filter(
      ([, value]) => typeof value === 'function',
    );

    expect(methods.sort()).toEqual(['list', 'record']);
    expect(fields).toEqual([]);
  });
});
