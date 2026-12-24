import { Module } from '@nestjs/common';
import { BaseCvController } from './base-cv.controller.js';
import { BaseCvService } from './base-cv.service.js';
import { CvPreviewController } from './cv-preview.controller.js';
import { CvRepository } from './cv.repository.js';

@Module({
  controllers: [BaseCvController, CvPreviewController],
  providers: [BaseCvService, CvRepository],
  exports: [BaseCvService],
})
export class CvModule {}
