import 'reflect-metadata';
import { type INestApplication, type Type } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import { buildOpenApiDocument } from './openapi-document.js';
import { ProblemFilter } from './problem/problem.filter.js';
import { strictValidationPipe } from './problem/validation.js';

/** Tamaño máximo del cuerpo de un pedido JSON. Lo que lo supera sale con 413. */
const MAX_BODY_SIZE = '1mb';

/**
 * Arma la app sin escuchar en un puerto: la usan `main.ts`, `openapi.ts` y los
 * tests. Las rutas van bajo `/api` y Swagger queda en `/api/docs` (el JSON en
 * `/api/docs-json`). Los tests pueden pasar otro módulo raíz para sumar
 * endpoints de prueba.
 */
export async function createApp(rootModule: Type = AppModule): Promise<INestApplication> {
  const quiet = process.env.NODE_ENV === 'test';
  const app = await NestFactory.create<NestExpressApplication>(rootModule, quiet ? { logger: ['error', 'warn'] } : {});
  app.useBodyParser('json', { limit: MAX_BODY_SIZE });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(strictValidationPipe());
  app.useGlobalFilters(new ProblemFilter());
  SwaggerModule.setup('api/docs', app, () => buildOpenApiDocument(app));
  return app;
}
