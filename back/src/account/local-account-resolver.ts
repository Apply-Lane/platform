import { Injectable, type OnApplicationBootstrap } from '@nestjs/common';
import { AccountResolver } from './account-resolver.js';
import { AccountService } from './account.service.js';

/**
 * Id fijo de la cuenta del usuario local. Este archivo es el único del back que
 * lo conoce: el resto recibe la cuenta del pedido.
 */
const LOCAL_ACCOUNT_ID = '00000000-0000-4000-8000-000000000001';

/**
 * Mientras no haya login (MVP), todo pedido es de la cuenta del usuario local,
 * dueña de todo dato (§5.8). No mira el pedido: ninguna cabecera, query ni
 * cookie puede elegir otra cuenta. Con login (post-MVP) cambia esta clase, y
 * además hay que decidir qué rutas no piden cuenta (`back/AGENTS.md`).
 */
@Injectable()
export class LocalAccountResolver extends AccountResolver implements OnApplicationBootstrap {
  constructor(private readonly accounts: AccountService) {
    super();
  }

  /** La cuenta local se crea sola en el primer arranque; reiniciar no crea otra. */
  async onApplicationBootstrap() {
    await this.accounts.ensureExists(LOCAL_ACCOUNT_ID);
  }

  async resolve(): Promise<string> {
    return LOCAL_ACCOUNT_ID;
  }
}
