import type { INestApplication, Type } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { AccountResolver } from '../src/account/account-resolver.js';
import { AppModule } from '../src/app.module.js';
import { composeRoot, configureApp } from '../src/app.js';
import { loadConfig, type AppConfig } from '../src/config/index.js';
import { LlmClient } from '../src/llm/index.js';
import { JsonLogger } from '../src/logging/index.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

export interface AccountApp {
  accountId: string;
  app: INestApplication;
}

interface Options {
  /** Una cuenta que ya existe, para probar un reinicio. */
  accountId?: string;
  /** El LLM falso. Sin él, la app usa el de verdad. */
  llm?: LlmClient;
}

/** Una app igual a la de `createApp()`, salvo que todo pedido es de una cuenta nueva. */
export async function startAsNewAccount(
  rootModule: Type = AppModule,
  config: AppConfig = loadConfig(),
  { accountId = randomUUID(), llm }: Options = {},
): Promise<AccountApp> {
  const resolver: AccountResolver = { resolve: async () => accountId };
  const builder = Test.createTestingModule({ imports: [composeRoot(rootModule, config)] })
    .overrideProvider(AccountResolver)
    .useValue(resolver);
  if (llm) builder.overrideProvider(LlmClient).useValue(llm);
  const moduleRef = await builder.compile();
  const app = configureApp(
    moduleRef.createNestApplication<NestExpressApplication>({ logger: new JsonLogger(config.logLevel) }),
  );
  await app.init();
  await app.get(PrismaService).account.upsert({
    where: { id: accountId },
    create: { id: accountId },
    update: {},
  });
  return { accountId, app };
}
