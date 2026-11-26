import { Logger } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';

const storage = new AsyncLocalStorage<{ requestId: string }>();

/** El identificador del pedido que se está atendiendo, si hay uno. */
export function currentRequestId(): string | undefined {
  return storage.getStore()?.requestId;
}

/** Pedidos que se registran en `debug` cuando salen bien: los hace Docker cada pocos segundos. */
const HEALTH_PATH = /^\/api\/health(\/|$)/;

/**
 * Middleware de Express que va antes que todo: le da a cada pedido un
 * identificador (que también sale en la respuesta, `X-Request-Id`), lo deja
 * disponible para todo log que se escriba mientras se atiende, y al terminar
 * registra método, ruta, estado y duración. Nunca registra el cuerpo, los
 * encabezados ni la query del pedido.
 */
export function requestLogging() {
  const logger = new Logger('HTTP');
  return (request: Request, response: Response, next: NextFunction) => {
    const requestId = randomUUID();
    const startedAt = performance.now();
    response.setHeader('X-Request-Id', requestId);
    response.on('close', () => {
      const path = request.originalUrl.split('?')[0];
      const status = response.statusCode;
      const record = {
        requestId,
        method: request.method,
        path,
        status,
        durationMs: Math.round((performance.now() - startedAt) * 10) / 10,
        ...(!response.writableFinished && { aborted: true }),
      };
      const quiet = HEALTH_PATH.test(path) && status < 400;
      logger[quiet ? 'debug' : 'log'](`${request.method} ${path} ${status}`, record);
    });
    storage.run({ requestId }, next);
  };
}
