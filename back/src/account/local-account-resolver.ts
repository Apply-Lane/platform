import { Injectable, type OnApplicationBootstrap } from '@nestjs/common';
import { AccountResolver } from './account-resolver.js';
import { AccountService } from './account.service.js';

export const LOCAL_ACCOUNT_ID = '00000000-0000-4000-8000-000000000001';

/** Ignora el pedido a propósito: ninguna cabecera, query ni cookie puede elegir otra cuenta. */
@Injectable()
export class LocalAccountResolver extends AccountResolver implements OnApplicationBootstrap {
  constructor(private readonly accounts: AccountService) {
    super();
  }

  async onApplicationBootstrap() {
    await this.accounts.ensureExists(LOCAL_ACCOUNT_ID);
  }

  async resolve(): Promise<string> {
    return LOCAL_ACCOUNT_ID;
  }
}
