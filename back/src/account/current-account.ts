import { createParamDecorator, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { AccountResolver } from './account-resolver.js';

const accountOfRequest = new WeakMap<Request, string>();

@Injectable()
export class CurrentAccountGuard implements CanActivate {
  constructor(private readonly resolver: AccountResolver) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    accountOfRequest.set(request, await this.resolver.resolve(request));
    return true;
  }
}

export const CurrentAccount = createParamDecorator((_data: unknown, context: ExecutionContext): string => {
  const accountId = accountOfRequest.get(context.switchToHttp().getRequest<Request>());
  if (!accountId) {
    throw new Error('El pedido no tiene cuenta: @CurrentAccount() necesita que la app importe AccountModule.');
  }
  return accountId;
});
