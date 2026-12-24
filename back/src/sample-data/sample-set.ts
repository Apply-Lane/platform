import { isDeepStrictEqual } from 'node:util';
import { sampleId } from './sample-id.js';

/** Lo que tiene que ofrecer el servicio de un módulo para que su entidad tenga datos de ejemplo. */
export interface SampleStore<Sample, Stored extends Sample> {
  list(accountId: string): Promise<{ id: string }[]>;
  find(accountId: string, id: string): Promise<Stored>;
  create(accountId: string, sample: Sample, id: string): Promise<unknown>;
  /** Borra solo si nadie cambió la fila desde que se leyó y no cuelga nada de ella, y dice si la borró. */
  deleteIfUnchanged(accountId: string, read: Stored): Promise<boolean>;
}

export class SampleSet<Sample extends object, Stored extends Sample> {
  constructor(
    readonly entity: string,
    private readonly samples: Record<string, Sample>,
    private readonly store: SampleStore<Sample, Stored>,
  ) {}

  async load(accountId: string): Promise<{ created: number; existing: number }> {
    const existing = await this.stored(accountId);
    const missing = this.entries(accountId).filter(({ id }) => !existing.some((entry) => entry.id === id));
    for (const { id, sample } of missing) await this.store.create(accountId, sample, id);
    return { created: missing.length, existing: existing.length };
  }

  /** Borra los que siguen como se cargaron, o también los editados con `discardEdits`. `edited`: las claves de los que conservó. */
  async clear(accountId: string, discardEdits: boolean): Promise<{ deleted: number; edited: string[] }> {
    const edited: string[] = [];
    let deleted = 0;
    for (const { key, id, sample } of await this.stored(accountId)) {
      const read = await this.store.find(accountId, id);
      const discard = discardEdits || isUnchanged(sample, read);
      if (discard && (await this.store.deleteIfUnchanged(accountId, read))) deleted++;
      else edited.push(key);
    }
    return { deleted, edited };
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
