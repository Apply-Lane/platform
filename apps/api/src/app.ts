import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

/**
 * Arma la app sin escuchar en un puerto: la usan `main.ts` y los tests.
 * oRPC lee el cuerpo de cada pedido por su cuenta, así que el body parser de
 * Nest queda apagado.
 */
export async function createApp(): Promise<INestApplication> {
  const quiet = process.env.NODE_ENV === 'test';
  return NestFactory.create(AppModule, {
    bodyParser: false,
    ...(quiet && { logger: ['error', 'warn'] }),
  });
}
