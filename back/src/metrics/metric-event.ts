/**
 * Catálogo de los tipos de evento de las métricas (§5.10). Cada miembro es un
 * tipo: su `type`, las referencias que aplican y `data`, su dato propio. Es lo
 * único que acepta `MetricsService.record`: un `type` que no está acá, o un
 * evento al que le falta una referencia o que trae otro dato, no compila.
 *
 * Cada ticket que registra un hecho suma acá su tipo. Cómo: back/AGENTS.md,
 * «Eventos de las métricas».
 */
type Catalog =
  /**
   * De prueba: muestra la forma y lo usan los tests del registro
   * (`test/metrics.e2e-spec.ts`). Ningún área lo registra, y queda aunque se
   * sumen tipos reales, así esos tests no dependen de un área.
   */
  { type: 'example.recorded'; cvId: string; jobPostingId?: string; data: { count: number; note?: string } };

/**
 * Las referencias que puede llevar un evento. Cada una es el id de una fila de
 * otro módulo y tiene su columna en `metric_events`, sin clave foránea. Una
 * referencia nueva necesita su columna (y su migración).
 */
export const METRIC_EVENT_REFERENCES = ['cvId', 'jobPostingId', 'analysisId', 'suggestionId', 'applicationId'] as const;

export type MetricEventReference = (typeof METRIC_EVENT_REFERENCES)[number];

/** Un valor JSON: lo que puede ir en `data`. */
type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** La forma de todo evento del catálogo. */
export type MetricEventShape = { type: string; data: { [key: string]: Json } } & {
  [Reference in MetricEventReference]?: string;
};

/** Las claves de un evento que no son `type`, `data` ni una referencia conocida. */
type UnknownKeys<Event> = Event extends unknown ? Exclude<keyof Event, 'type' | 'data' | MetricEventReference> : never;

/** Las claves de `type` de un catálogo que no son un literal, como `string` o `cv.${string}`. */
type OpenTypes<Events extends MetricEventShape> =
  Record<never, never> extends Record<Events['type'], 1> ? Events['type'] : never;

/** Si `T` es una unión de más de un miembro. */
type IsUnion<T, All = T> = T extends unknown ? ([All] extends [T] ? false : true) : never;

/** Los `type` que más de un miembro del catálogo usa, cada uno con su forma. */
type RepeatedTypes<Events extends MetricEventShape> = {
  [Type in Events['type']]: true extends IsUnion<Extract<Events, { type: Type }>> ? Type : never;
}[Events['type']];

/**
 * El catálogo, si todos sus tipos tienen la forma de un evento. Si uno no la
 * tiene, falla acá. Si un tipo trae una clave de más, si un `type` no es un
 * literal (así `record` aceptaría cualquiera) o si dos miembros comparten
 * `type` con formas distintas, `MetricEvent` pasa a ser un mensaje que lo nombra
 * y ningún `record` compila. Se exporta para probarlo; afuera del módulo se usa
 * `MetricEvent`.
 */
export type Checked<Events extends MetricEventShape> = [UnknownKeys<Events>] extends [never]
  ? [OpenTypes<Events>] extends [never]
    ? [RepeatedTypes<Events>] extends [never]
      ? Events
      : `Dos tipos de evento de las métricas con el mismo type: ${RepeatedTypes<Events>}`
    : 'Un tipo de evento de las métricas tiene un type que no es un literal'
  : `Clave desconocida en un evento de las métricas: ${UnknownKeys<Events> & string}`;

/** Un evento del catálogo, como lo recibe `MetricsService.record`. */
export type MetricEvent = Checked<Catalog>;

/** Un evento ya registrado: el mismo, más la hora en que se registró. */
export type RecordedMetricEvent = MetricEvent & { occurredAt: Date };
