import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { parseArgs } from 'node:util';
import { AccountModule, LOCAL_ACCOUNT_ID } from './account/index.js';
import { composeRoot } from './app.js';
import type { AppConfig } from './config/index.js';
import { JsonLogger } from './logging/index.js';
import { PrismaModule } from './prisma/index.js';
import {
  SampleDataModule,
  SampleDataService,
  type SampleDataOptions,
  type SampleSetResult,
} from './sample-data/index.js';

const USAGE = `Uso: npm run db:seed [-- --reset [--discard-edits]]
  --reset          borra los datos de ejemplo y los vuelve a cargar; conserva los que editaste
  --discard-edits  con --reset, borra también los que editaste
Lo que creaste vos no se borra nunca.`;

@Module({ imports: [PrismaModule, AccountModule, SampleDataModule] })
class SeedModule {}

/** Un error que se muestra tal cual, sin traza. */
export class SeedError extends Error {}

export async function runSeed(args: string[], config: AppConfig): Promise<string> {
  if (config.isProduction) {
    throw new SeedError('Los datos de ejemplo no se cargan en producción. No se tocó la base.');
  }
  const options = parseOptions(args);
  const app = await NestFactory.createApplicationContext(composeRoot(SeedModule, config), {
    logger: new JsonLogger('warn'),
    abortOnError: false,
  });
  try {
    return describe(await app.get(SampleDataService).load(LOCAL_ACCOUNT_ID, options));
  } finally {
    await app.close();
  }
}

function parseOptions(args: string[]): SampleDataOptions {
  let values;
  try {
    ({ values } = parseArgs({ args, options: { reset: { type: 'boolean' }, 'discard-edits': { type: 'boolean' } } }));
  } catch {
    throw new SeedError(USAGE);
  }
  if (values['discard-edits'] && !values.reset) throw new SeedError(USAGE);
  return { reset: values.reset, discardEdits: values['discard-edits'] };
}

function describe(results: SampleSetResult[]): string {
  const lines = results.map(
    ({ entity, created, existing }) => `  ${entity}: ${created} nuevos, ${existing} ya estaban`,
  );
  const edited = results.flatMap(({ entity, edited }) => edited.map((key) => `  ${entity}: ${key}`));
  const notice = [
    'Estos no se borraron porque ya no son iguales al ejemplo original. Para borrarlos también: --reset --discard-edits',
    ...edited,
  ];
  return ['Datos de ejemplo en la cuenta local:', ...lines, ...(edited.length ? notice : [])].join('\n');
}
