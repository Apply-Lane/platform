import { Injectable, type OnApplicationBootstrap } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AccountDto } from './account.dto.js';

/**
 * Id fijo de la cuenta del usuario local. Mientras no haya login (MVP) es la
 * única cuenta y dueña de todo dato (§5.8).
 */
export const LOCAL_ACCOUNT_ID = '00000000-0000-4000-8000-000000000001';

@Injectable()
export class AccountService implements OnApplicationBootstrap {
  constructor(private readonly prisma: PrismaService) {}

  /** La cuenta se crea sola en el primer arranque (idempotente). */
  async onApplicationBootstrap() {
    await this.prisma.account.upsert({
      where: { id: LOCAL_ACCOUNT_ID },
      create: { id: LOCAL_ACCOUNT_ID },
      update: {},
    });
  }

  /** La cuenta local. Existe siempre después del arranque. */
  async localAccount(): Promise<AccountDto> {
    const row = await this.prisma.account.findUniqueOrThrow({ where: { id: LOCAL_ACCOUNT_ID } });
    return { id: row.id, createdAt: row.createdAt.toISOString() };
  }
}
