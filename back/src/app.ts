import 'reflect-metadata';
import { Module, type DynamicModule, type INestApplication, type Type } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import { ConfigModule, loadConfig, type AppConfig } from './config/index.js';
import { JsonLogger, requestLogging } from './logging/index.js';
import { buildOpenApiDocument } from './openapi-document.js';
import { ProblemFilter, strictValidationPipe } from './problem/index.js';

/** Tamaño máximo del cuerpo de un pedido JSON. Lo que lo supera sale con 413. */
const MAX_BODY_SIZE = '1mb';

/** La raíz de la app: la configuración, global, más el módulo raíz que se pida. */
@Module({})
class Root {}

/**
 * Arma la app sin escuchar en un puerto: la usan `main.ts`, `openapi.ts` y los
 * tests. Las rutas van bajo `/api` y Swagger queda en `/api/docs` (el JSON en
 * `/api/docs-json`). Los tests pueden pasar otro módulo raíz para sumar
 * endpoints de prueba. Sin `config`, la lee del entorno: si falta una variable
 * o es inválida, falla antes de armar nada.
 */
export async function createApp(
  rootModule: Type = AppModule,
  config: AppConfig = loadConfig(),
): Promise<INestApplication> {
  const app = await NestFactory.create<NestExpressApplication>(composeRoot(rootModule, config), {
    logger: new JsonLogger(config.logLevel),
  });
  return configureApp(app);
}

/**
 * El módulo que arranca Nest: la configuración más el módulo raíz. Lo exporta
 * para los tests que arman la app con `@nestjs/testing` (`test/accounts.ts`).
 */
export function composeRoot(rootModule: Type, config: AppConfig): DynamicModule {
  return { module: Root, imports: [ConfigModule.forRoot(config), rootModule] };
}

/** Lo que toda app lleva además de sus módulos: logs, cuerpo, prefijo, validación, errores y Swagger. */
export function configureApp<App extends NestExpressApplication>(app: App): App {
  // Antes que el parser del cuerpo, para que también un pedido rechazado ahí tenga su id y su registro.
  app.use(requestLogging());
  app.useBodyParser('json', { limit: MAX_BODY_SIZE });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(strictValidationPipe());
  app.useGlobalFilters(new ProblemFilter());
  SwaggerModule.setup('api/docs', app, () => buildOpenApiDocument(app));
  return app;
}
