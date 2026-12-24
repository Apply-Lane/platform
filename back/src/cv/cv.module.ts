import { Module } from '@nestjs/common';
import { MetricsModule } from '../metrics/index.js';
import { PdfModule } from '../pdf/index.js';
import { BaseCvController } from './base-cv.controller.js';
import { BaseCvService } from './base-cv.service.js';
import { CvExportController } from './cv-export.controller.js';
import { CvExportService } from './cv-export.service.js';
import { CvPreviewController } from './cv-preview.controller.js';
import { CvRepository } from './cv.repository.js';

@Module({
  imports: [MetricsModule, PdfModule],
  controllers: [BaseCvController, CvPreviewController, CvExportController],
  providers: [BaseCvService, CvExportService, CvRepository],
  exports: [BaseCvService],
})
export class CvModule {}
