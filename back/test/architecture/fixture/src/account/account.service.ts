import { PrismaService } from '../prisma/index.js';

export class AccountService {
  constructor(private readonly prisma: PrismaService) {}

  // Bien: `account` toca su propia tabla.
  all() {
    return this.prisma.account.findMany();
  }
}
