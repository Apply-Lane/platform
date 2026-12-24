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
import { requestGuard } from './request-guard.js';

const MAX_BODY_SIZE = '1mb';

@Module({})
class Root {}

export async function createApp(
  rootModule: Type = AppModule,
  config: AppConfig = loadConfig(),
): Promise<INestApplication> {
  const app = await NestFactory.create<NestExpressApplication>(composeRoot(rootModule, config), {
    logger: new JsonLogger(config.logLevel),
  });
  return configureApp(app);
}

export function composeRoot(rootModule: Type, config: AppConfig): DynamicModule {
  return { module: Root, imports: [ConfigModule.forRoot(config), rootModule] };
}

export function configureApp<App extends NestExpressApplication>(app: App): App {
  // Antes que el parser del cuerpo, para que también un pedido rechazado ahí tenga su id y su registro.
  app.use(requestLogging());
  app.use(requestGuard());
  app.useBodyParser('json', { limit: MAX_BODY_SIZE });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(strictValidationPipe());
  app.useGlobalFilters(new ProblemFilter());
  SwaggerModule.setup('api/docs', app, () => buildOpenApiDocument(app));
  return app;
}
