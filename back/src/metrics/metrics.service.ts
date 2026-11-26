import { Injectable } from '@nestjs/common';
import { isDeepStrictEqual } from 'node:util';
import { PrismaService } from '../prisma/index.js';
import {
  METRIC_EVENT_REFERENCES,
  type MetricEvent,
  type MetricEventReference,
  type MetricEventShape,
  type RecordedMetricEvent,
} from './metric-event.js';

type ReferenceColumns = Record<MetricEventReference, string | null>;

/**
 * El registro de eventos de las métricas (§5.10): de acá salen las cinco. Solo
 * se agrega: registrar es la única escritura, y no hay operación para editar ni
 * borrar un evento. Los eventos quedan en la base local (§5.8).
 */
@Injectable()
export class MetricsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Registra un hecho de la cuenta, con la hora en que se registra.
   *
   * El mismo hecho dos veces seguidas deja un solo evento: si el último evento
   * de la cuenta con el mismo `type` y las mismas referencias tiene el mismo
   * `data`, no guarda otro. Vale también para dos pedidos simultáneos, como un
   * doble clic. Un hecho igual a uno anterior, con otro distinto en el medio,
   * sí se guarda.
   */
  async record(accountId: string, event: MetricEvent): Promise<void> {
    const { type, data, ...references }: MetricEventShape = event;
    const columns = referenceColumns(references);
    await this.prisma.$transaction(async (tx) => {
      // Los registros de una cuenta se hacen de a uno: el segundo de dos simultáneos ve al primero.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`metric_events:${accountId}`}, 0))`;
      const last = await tx.metricEvent.findFirst({
        where: { accountId, type, ...columns },
        orderBy: { occurredAt: 'desc' },
        select: { data: true },
      });
      if (last && isDeepStrictEqual(last.data, asStored(data))) return;
      await tx.metricEvent.create({ data: { accountId, type, ...columns, data } });
    });
  }

  /** Los eventos de la cuenta, del más viejo al más nuevo. */
  async list(accountId: string): Promise<RecordedMetricEvent[]> {
    const rows = await this.prisma.metricEvent.findMany({ where: { accountId }, orderBy: { occurredAt: 'asc' } });
    return rows.map(({ type, data, occurredAt, ...row }) => {
      const references = METRIC_EVENT_REFERENCES.filter((name) => row[name] !== null).map((name) => [name, row[name]]);
      return { type, ...Object.fromEntries(references), data, occurredAt } as RecordedMetricEvent;
    });
  }
}

/** Una columna por referencia: la que el evento no lleva queda en `null`. */
function referenceColumns(references: Partial<Record<MetricEventReference, string>>): ReferenceColumns {
  return Object.fromEntries(
    METRIC_EVENT_REFERENCES.map((name) => [name, references[name] ?? null]),
  ) as ReferenceColumns;
}

/** El dato como vuelve de la base: JSON, sin las claves con `undefined`. */
function asStored(data: MetricEventShape['data']): unknown {
  return JSON.parse(JSON.stringify(data));
}
