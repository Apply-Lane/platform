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

/** Una cuenta de prueba y la app que atiende sus pedidos. */
export interface AccountApp {
  accountId: string;
  /** Ya inicializada. Todo pedido que recibe es de `accountId`. Se cierra en el test. */
  app: INestApplication;
}

/**
 * Crea una cuenta nueva y arranca una app igual a la de `createApp()`, salvo
 * que todo pedido es de esa cuenta. Sirve para probar el aislamiento: lo que
 * creó la cuenta local (con `createApp()`) le responde 404 a esta.
 *
 * Es la única forma de pedir como otra cuenta, y existe solo en los tests:
 * reemplaza el `AccountResolver` con `@nestjs/testing`. En producción no hay
 * cabecera, parámetro ni variable que elija la cuenta.
 */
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
