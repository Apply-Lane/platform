import type { INestApplication, Type } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { AccountResolver } from '../src/account/account-resolver.js';
import { AppModule } from '../src/app.module.js';
import { composeRoot, configureApp } from '../src/app.js';
import { loadConfig, type AppConfig } from '../src/config/index.js';
import { JsonLogger } from '../src/logging/index.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

export interface AccountApp {
  accountId: string;
  app: INestApplication;
}

/** Una app igual a la de `createApp()`, salvo que todo pedido es de una cuenta nueva. */
export async function startAsNewAccount(
  rootModule: Type = AppModule,
  config: AppConfig = loadConfig(),
): Promise<AccountApp> {
  const accountId = randomUUID();
  const resolver: AccountResolver = { resolve: async () => accountId };
  const moduleRef = await Test.createTestingModule({ imports: [composeRoot(rootModule, config)] })
    .overrideProvider(AccountResolver)
    .useValue(resolver)
    .compile();
  const app = configureApp(
    moduleRef.createNestApplication<NestExpressApplication>({ logger: new JsonLogger(config.logLevel) }),
  );
  await app.init();
  await app.get(PrismaService).account.create({ data: { id: accountId } });
  return { accountId, app };
}
