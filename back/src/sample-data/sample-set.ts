import { isDeepStrictEqual } from 'node:util';
import { sampleId } from './sample-id.js';

/** Lo que tiene que ofrecer el servicio de un módulo para que su entidad tenga datos de ejemplo. */
export interface SampleStore<Sample> {
  list(accountId: string): Promise<{ id: string }[]>;
  find(accountId: string, id: string): Promise<Sample>;
  create(accountId: string, sample: Sample, id: string): Promise<unknown>;
  delete(accountId: string, id: string): Promise<void>;
}

export class SampleSet<Sample extends object> {
  constructor(
    readonly entity: string,
    private readonly samples: Record<string, Sample>,
    private readonly store: SampleStore<Sample>,
  ) {}

  async load(accountId: string): Promise<{ created: number; existing: number }> {
    const existing = await this.stored(accountId);
    const missing = this.entries(accountId).filter(({ id }) => !existing.some((entry) => entry.id === id));
    for (const { id, sample } of missing) await this.store.create(accountId, sample, id);
    return { created: missing.length, existing: existing.length };
  }

  /** Borra los que siguen como se cargaron, o todos con `discardEdits`. Devuelve las claves de los que conservó. */
  async clear(accountId: string, discardEdits: boolean): Promise<string[]> {
    const edited: string[] = [];
    for (const { key, id, sample } of await this.stored(accountId)) {
      if (discardEdits || isUnchanged(sample, await this.store.find(accountId, id))) {
        await this.store.delete(accountId, id);
      } else {
        edited.push(key);
      }
    }
    return edited;
  }

  private async stored(accountId: string) {
    const ids = new Set((await this.store.list(accountId)).map(({ id }) => id));
    return this.entries(accountId).filter(({ id }) => ids.has(id));
  }

  private entries(accountId: string) {
    return Object.entries(this.samples).map(([key, sample]) => ({
      key,
      sample,
      id: sampleId(accountId, this.entity, key),
    }));
  }
}

function isUnchanged<Sample extends object>(sample: Sample, stored: Sample): boolean {
  return (Object.keys(sample) as (keyof Sample)[]).every((key) =>
    isDeepStrictEqual(asJson(stored[key]), asJson(sample[key])),
  );
}

/** Lo guardado vuelve como instancia de su DTO: se compara el dato, no la clase. */
function asJson(value: unknown): unknown {
  return JSON.parse(JSON.stringify(value));
}
