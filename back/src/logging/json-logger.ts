import { ConsoleLogger, type LogLevel } from '@nestjs/common';
import { LOG_LEVELS } from '../config/index.js';
import { currentRequestId } from './request-context.js';

/** Red de seguridad: lo primero es no loguear credenciales. Un nombre nuevo de clave se suma acá. */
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
  'id_token',
  'session',
  'state',
  'nonce',
  'codeVerifier',
  'code_verifier',
  'authorizationUrl',
  'authorization',
  'cookie',
  'set-cookie',
  'credential',
  'credentials',
  'privateKey',
];

export class JsonLogger extends ConsoleLogger {
  constructor(level: LogLevel) {
    super({
      json: true,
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
