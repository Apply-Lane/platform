import { createParamDecorator, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { AccountResolver } from './account-resolver.js';

/** La cuenta de cada pedido en curso. Fuera de este archivo no se lee ni se escribe. */
const accountOfRequest = new WeakMap<Request, string>();

/**
 * Guard global (lo registra `AccountModule`): antes de cada controlador le
 * pregunta al `AccountResolver` de quién es el pedido y lo deja anotado para
 * `@CurrentAccount()`. No rechaza ningún pedido.
 */
@Injectable()
export class CurrentAccountGuard implements CanActivate {
  constructor(private readonly resolver: AccountResolver) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    accountOfRequest.set(request, await this.resolver.resolve(request));
    return true;
  }
}

/**
 * El id de la cuenta dueña del pedido, para que el controlador se lo pase al
 * servicio: `get(@CurrentAccount() accountId: string)`. Es la única forma de
 * conocer la cuenta en un controlador.
 */
export const CurrentAccount = createParamDecorator((_data: unknown, context: ExecutionContext): string => {
  const accountId = accountOfRequest.get(context.switchToHttp().getRequest<Request>());
  if (!accountId) {
    throw new Error('El pedido no tiene cuenta: @CurrentAccount() necesita que la app importe AccountModule.');
  }
  return accountId;
});
