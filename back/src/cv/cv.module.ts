import { Module } from '@nestjs/common';
import { BaseCvController } from './base-cv.controller.js';
import { BaseCvService } from './base-cv.service.js';
import { CvRepository } from './cv.repository.js';

@Module({ controllers: [BaseCvController], providers: [BaseCvService, CvRepository], exports: [BaseCvService] })
export class CvModule {}
