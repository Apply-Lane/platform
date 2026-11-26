import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AccountResolver } from './account-resolver.js';
import { AccountController } from './account.controller.js';
import { AccountService } from './account.service.js';
import { CurrentAccountGuard } from './current-account.js';
import { LocalAccountResolver } from './local-account-resolver.js';

/**
 * La cuenta y la cuenta de cada pedido. Importarlo registra el guard global que
 * resuelve la cuenta de todo pedido con `AccountResolver` (en el MVP, siempre
 * la local).
 */
@Module({
  controllers: [AccountController],
  providers: [
    AccountService,
    { provide: AccountResolver, useClass: LocalAccountResolver },
    { provide: APP_GUARD, useClass: CurrentAccountGuard },
  ],
})
export class AccountModule {}
