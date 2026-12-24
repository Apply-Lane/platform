import { Module } from '@nestjs/common';
import { AccountModule } from './account/index.js';
import { AnalysisModule } from './analysis/index.js';
import { CvModule } from './cv/index.js';
import { HealthModule } from './health/index.js';
import { JobPostingModule } from './job-posting/index.js';
import { LlmModule } from './llm/index.js';
import { MetricsModule } from './metrics/index.js';
import { PdfModule } from './pdf/index.js';
import { PrismaModule } from './prisma/index.js';

@Module({
  imports: [
    PrismaModule,
    HealthModule,
    AccountModule,
    MetricsModule,
    JobPostingModule,
    CvModule,
    LlmModule,
    PdfModule,
    AnalysisModule,
  ],
})
export class AppModule {}
