import { Module } from '@nestjs/common';
import { AccountModule } from './account/index.js';
import { HealthModule } from './health/index.js';
import { MetricsModule } from './metrics/index.js';
import { PrismaModule } from './prisma/index.js';

@Module({ imports: [PrismaModule, HealthModule, AccountModule, MetricsModule] })
export class AppModule {}
