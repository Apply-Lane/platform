import type { Request } from 'express';

/** También es el token de Nest: los tests lo reemplazan para pedir como otra cuenta. */
export abstract class AccountResolver {
  abstract resolve(request: Request): Promise<string>;
}
