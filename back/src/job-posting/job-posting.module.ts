import { Module } from '@nestjs/common';
import { LlmModule } from '../llm/index.js';
import { MetricsModule } from '../metrics/index.js';
import { JobPostingController } from './job-posting.controller.js';
import { JobPostingExtractor } from './job-posting.extractor.js';
import { JobPostingService } from './job-posting.service.js';

@Module({
  imports: [LlmModule, MetricsModule],
  controllers: [JobPostingController],
  providers: [JobPostingExtractor, JobPostingService],
  exports: [JobPostingService],
})
export class JobPostingModule {}
