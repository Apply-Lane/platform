import type { Request } from 'express';

/**
 * El único lugar del back que responde «¿de qué cuenta es este pedido?». Es
 * también el token de Nest: `AccountModule` lo provee con la implementación de
 * producción, y los tests lo reemplazan para pedir como otra cuenta.
 *
 * Corre en cada pedido, incluidos los de salud, antes que el controlador. Nadie
 * más lo llama: los controladores reciben la cuenta con `@CurrentAccount()`.
 */
export abstract class AccountResolver {
  /** El id de la cuenta dueña del pedido. */
  abstract resolve(request: Request): Promise<string>;
}
