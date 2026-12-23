import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/index.js';
import type { AccountDto } from './account.dto.js';

@Injectable()
export class AccountService {
  constructor(private readonly prisma: PrismaService) {}

  async ensureExists(accountId: string): Promise<void> {
    await this.prisma.account.upsert({ where: { id: accountId }, create: { id: accountId }, update: {} });
  }

  async find(accountId: string): Promise<AccountDto> {
    const row = await this.prisma.account.findUniqueOrThrow({ where: { id: accountId } });
    return { id: row.id, createdAt: row.createdAt.toISOString() };
  }
}
