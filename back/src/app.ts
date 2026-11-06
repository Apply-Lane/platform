import 'reflect-metadata';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import { buildOpenApiDocument } from './openapi-document.js';

/**
 * Arma la app sin escuchar en un puerto: la usan `main.ts`, `openapi.ts` y los
 * tests. Las rutas van bajo `/api` y Swagger queda en `/api/docs` (el JSON en
 * `/api/docs-json`).
 */
export async function createApp(): Promise<INestApplication> {
  const quiet = process.env.NODE_ENV === 'test';
  const app = await NestFactory.create(AppModule, quiet ? { logger: ['error', 'warn'] } : {});
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  SwaggerModule.setup('api/docs', app, () => buildOpenApiDocument(app));
  return app;
}
