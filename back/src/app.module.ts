import { Module } from '@nestjs/common';
import { AccountModule } from './account/index.js';
import { PrismaModule } from './prisma/index.js';

@Module({ imports: [PrismaModule, AccountModule] })
export class AppModule {}
