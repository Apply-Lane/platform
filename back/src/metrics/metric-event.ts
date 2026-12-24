/** Cómo sumar un tipo: docs/guias/eventos-de-metricas.md. */
type Catalog =
  /** De prueba: lo usan solo los tests del registro. */
  | { type: 'example.recorded'; cvId: string; jobPostingId?: string; data: { count: number; note?: string } }
  | { type: 'job_posting.loaded'; jobPostingId: string; data: Record<string, never> }
  | { type: 'cv.exported'; cvId: string; jobPostingId?: string; data: { exportId: string } };

/** Cada una es una columna de `metric_events`: sumar una necesita su migración. */
export const METRIC_EVENT_REFERENCES = ['cvId', 'jobPostingId', 'analysisId', 'suggestionId', 'applicationId'] as const;

export type MetricEventReference = (typeof METRIC_EVENT_REFERENCES)[number];

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type MetricEventShape = { type: string; data: { [key: string]: Json } } & {
  [Reference in MetricEventReference]?: string;
};

type UnknownKeys<Event> = Event extends unknown ? Exclude<keyof Event, 'type' | 'data' | MetricEventReference> : never;

/** Las claves de `type` de un catálogo que no son un literal, como `string` o `cv.${string}`. */
type OpenTypes<Events extends MetricEventShape> =
  Record<never, never> extends Record<Events['type'], 1> ? Events['type'] : never;

type IsUnion<T, All = T> = T extends unknown ? ([All] extends [T] ? false : true) : never;

type RepeatedTypes<Events extends MetricEventShape> = {
  [Type in Events['type']]: true extends IsUnion<Extract<Events, { type: Type }>> ? Type : never;
}[Events['type']];

/**
 * Con una clave de más, o un `type` repetido o que no es literal, da un mensaje de error en lugar del catálogo y
 * ningún `record` compila.
 */
export type Checked<Events extends MetricEventShape> = [UnknownKeys<Events>] extends [never]
  ? [OpenTypes<Events>] extends [never]
    ? [RepeatedTypes<Events>] extends [never]
      ? Events
      : `Dos tipos de evento de las métricas con el mismo type: ${RepeatedTypes<Events>}`
    : 'Un tipo de evento de las métricas tiene un type que no es un literal'
  : `Clave desconocida en un evento de las métricas: ${UnknownKeys<Events> & string}`;

export type MetricEvent = Checked<Catalog>;

export type RecordedMetricEvent = MetricEvent & { occurredAt: Date };
