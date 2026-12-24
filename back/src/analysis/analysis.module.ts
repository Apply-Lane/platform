import { Module } from '@nestjs/common';
import { CvModule } from '../cv/index.js';
import { JobPostingModule } from '../job-posting/index.js';
import { AnalysisController } from './analysis.controller.js';
import { AnalysisService } from './analysis.service.js';

@Module({
  imports: [CvModule, JobPostingModule],
  controllers: [AnalysisController],
  providers: [AnalysisService],
})
export class AnalysisModule {}
