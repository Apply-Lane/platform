import { Injectable } from '@nestjs/common';
import { BaseCvService } from '../cv/index.js';
import { JobPostingService } from '../job-posting/index.js';
import { PrismaService } from '../prisma/index.js';
import { BASE_CVS } from './base-cvs.js';
import { JOB_POSTINGS } from './job-postings.js';
import { SampleSet } from './sample-set.js';

const RUN_TIMEOUT_MS = 60_000;

export interface SampleDataOptions {
  /** Borra los datos de ejemplo antes de cargarlos, salvo los que el usuario editó. */
  reset?: boolean;
  /** Con `reset`, borra también los editados. */
  discardEdits?: boolean;
}

export interface SampleSetResult {
  entity: string;
  /** Los que borró `reset`. */
  deleted: number;
  created: number;
  existing: number;
  /** Las claves de los ejemplos que `reset` conservó porque estaban editados o exportados. */
  edited: string[];
}

@Injectable()
export class SampleDataService {
  private readonly sets;

  constructor(
    private readonly prisma: PrismaService,
    baseCvs: BaseCvService,
    jobPostings: JobPostingService,
  ) {
    // En orden: una entidad va después de las que referencia.
    this.sets = [new SampleSet('base-cv', BASE_CVS, baseCvs), new SampleSet('job-posting', JOB_POSTINGS, jobPostings)];
  }

  /** De a una corrida por cuenta: la segunda espera a que termine la primera. */
  load(accountId: string, options: SampleDataOptions = {}): Promise<SampleSetResult[]> {
    // La transacción solo sostiene el lock: los servicios escriben por sus propias conexiones.
    return this.prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`sample_data:${accountId}`}, 0))`;
        return this.run(accountId, options);
      },
      { timeout: RUN_TIMEOUT_MS },
    );
  }

  private async run(accountId: string, { reset = false, discardEdits = false }: SampleDataOptions) {
    const cleared = new Map<string, Pick<SampleSetResult, 'deleted' | 'edited'>>();
    if (reset) {
      for (const set of this.sets.toReversed()) cleared.set(set.entity, await set.clear(accountId, discardEdits));
    }
    const results: SampleSetResult[] = [];
    for (const set of this.sets) {
      const { entity } = set;
      results.push({ entity, deleted: 0, edited: [], ...cleared.get(entity), ...(await set.load(accountId)) });
    }
    return results;
  }
}
