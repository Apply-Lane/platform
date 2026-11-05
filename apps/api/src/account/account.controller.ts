import { contract } from '@apply-lane/contracts';
import { Controller } from '@nestjs/common';
import { Implement, implement } from '@orpc/nest';
import { AccountService } from './account.service.js';

@Controller()
export class AccountController {
  constructor(private readonly accounts: AccountService) {}

  @Implement(contract.account.getLocal)
  getLocal() {
    return implement(contract.account.getLocal).handler(() => this.accounts.localAccount());
  }
}
