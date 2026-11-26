import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AccountDto } from './account.dto.js';
import { AccountService } from './account.service.js';
import { CurrentAccount } from './current-account.js';

@ApiTags('account')
@Controller('account')
export class AccountController {
  constructor(private readonly accounts: AccountService) {}

  @Get()
  @ApiOperation({ operationId: 'getLocalAccount', summary: 'Cuenta del usuario local' })
  @ApiOkResponse({ type: AccountDto })
  get(@CurrentAccount() accountId: string): Promise<AccountDto> {
    return this.accounts.find(accountId);
  }
}
