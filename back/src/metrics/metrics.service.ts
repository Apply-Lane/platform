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

/** Solo se agrega: no hay operación para editar ni borrar un evento. */
@Injectable()
export class MetricsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Si el último evento con el mismo `type` y las mismas referencias tiene el mismo `data`, no guarda otro (doble clic). */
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

  async list(accountId: string): Promise<RecordedMetricEvent[]> {
    const rows = await this.prisma.metricEvent.findMany({ where: { accountId }, orderBy: { occurredAt: 'asc' } });
    return rows.map(({ type, data, occurredAt, ...row }) => {
      const references = METRIC_EVENT_REFERENCES.filter((name) => row[name] !== null).map((name) => [name, row[name]]);
      return { type, ...Object.fromEntries(references), data, occurredAt } as RecordedMetricEvent;
    });
  }
}

function referenceColumns(references: Partial<Record<MetricEventReference, string>>): ReferenceColumns {
  return Object.fromEntries(
    METRIC_EVENT_REFERENCES.map((name) => [name, references[name] ?? null]),
  ) as ReferenceColumns;
}

/** El dato como vuelve de la base: JSON, sin las claves con `undefined`. */
function asStored(data: MetricEventShape['data']): unknown {
  return JSON.parse(JSON.stringify(data));
}
