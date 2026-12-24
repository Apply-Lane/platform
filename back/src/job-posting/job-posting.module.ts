import { Module } from '@nestjs/common';
import { MetricsModule } from '../metrics/index.js';
import { JobPostingController } from './job-posting.controller.js';
import { JobPostingService } from './job-posting.service.js';

@Module({
  imports: [MetricsModule],
  controllers: [JobPostingController],
  providers: [JobPostingService],
  exports: [JobPostingService],
})
export class JobPostingModule {}
