import { ConsoleLogger, type LogLevel } from '@nestjs/common';
import { LOG_LEVELS } from '../config/index.js';
import { currentRequestId } from './request-context.js';

/**
 * Campos que se tapan con «[REDACTED]» donde aparezcan, a cualquier
 * profundidad y sin distinguir mayúsculas. Es una red de seguridad: lo primero
 * es no loguear credenciales. Un nombre nuevo de clave o credencial se suma acá.
 */
export const REDACTED_KEYS = [
  'key',
  'apiKey',
  'api_key',
  'x-api-key',
  'secret',
  'clientSecret',
  'client_secret',
  'password',
  'passwd',
  'token',
  'accessToken',
  'access_token',
  'refreshToken',
  'refresh_token',
  'idToken',
  'authorization',
  'cookie',
  'set-cookie',
  'credentials',
  'privateKey',
];

/**
 * El logger del back: el `ConsoleLogger` de Nest en modo JSON, una línea por
 * registro en stdout, con el identificador del pedido en curso (`requestId`)
 * y los campos de credenciales tapados. Los parámetros estructurados
 * (`logger.log('mensaje', { campo })`) van en la raíz del registro.
 */
export class JsonLogger extends ConsoleLogger {
  constructor(level: LogLevel) {
    super({
      json: true,
      // Un nivel habilita ese y los más graves (LOG_LEVELS va de menor a mayor).
      logLevels: LOG_LEVELS.slice(LOG_LEVELS.indexOf(level)),
      redact: REDACTED_KEYS,
      flattenParams: true,
    });
  }

  protected override getJsonLogObject(...args: Parameters<ConsoleLogger['getJsonLogObject']>) {
    const record = super.getJsonLogObject(...args);
    const requestId = currentRequestId();
    return requestId ? { ...record, requestId } : record;
  }

  /** Todo a stdout, también los errores: Docker junta ahí los logs del contenedor. */
  protected override printMessages(...args: Parameters<ConsoleLogger['printMessages']>) {
    const [messages, context, logLevel, , errorStack, params] = args;
    super.printMessages(messages, context, logLevel, 'stdout', errorStack, params);
  }
}
