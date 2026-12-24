import { Module } from '@nestjs/common';
import { CvModule } from '../cv/index.js';
import { JobPostingModule } from '../job-posting/index.js';
import { SampleDataService } from './sample-data.service.js';

/** No está en `AppModule`: lo usa solo el comando `seed`. */
@Module({ imports: [CvModule, JobPostingModule], providers: [SampleDataService], exports: [SampleDataService] })
export class SampleDataModule {}
