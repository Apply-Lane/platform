import { Module } from '@nestjs/common';
import { AccountModule } from './account/account.module.js';
import { PrismaModule } from './prisma/prisma.module.js';

@Module({ imports: [PrismaModule, AccountModule] })
export class AppModule {}
