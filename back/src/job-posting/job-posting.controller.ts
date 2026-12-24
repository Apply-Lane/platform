import { Body, Controller, Delete, Get, HttpCode, Patch, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentAccount } from '../account/index.js';
import { IdParam } from '../validation/index.js';
import { ClientSignal } from '../client-signal/index.js';
import {
  CreateJobPostingDto,
  ExtractJobPostingDto,
  JobPostingDto,
  JobPostingExtractionDto,
  JobPostingSummaryDto,
  UpdateJobPostingDto,
} from './job-posting.dto.js';
import { JobPostingExtractor } from './job-posting.extractor.js';
import { JobPostingService } from './job-posting.service.js';

@ApiTags('job-postings')
@Controller('job-postings')
export class JobPostingController {
  constructor(
    private readonly jobPostings: JobPostingService,
    private readonly extractor: JobPostingExtractor,
  ) {}

  @Post()
  @ApiOperation({ operationId: 'createJobPosting', summary: 'Guarda una oferta' })
  @ApiCreatedResponse({ type: JobPostingDto })
  create(@CurrentAccount() accountId: string, @Body() body: CreateJobPostingDto): Promise<JobPostingDto> {
    return this.jobPostings.create(accountId, body);
  }

  @Post('extraction')
  @HttpCode(200)
  @ApiOperation({
    operationId: 'extractJobPosting',
    summary: 'Saca los datos de una oferta de su texto, con el LLM. No guarda nada',
  })
  @ApiOkResponse({ type: JobPostingExtractionDto })
  extract(
    @CurrentAccount() accountId: string,
    @Body() body: ExtractJobPostingDto,
    @ClientSignal() signal: AbortSignal,
  ): Promise<JobPostingExtractionDto> {
    return this.extractor.extract(accountId, body, signal);
  }

  @Get()
  @ApiOperation({ operationId: 'listJobPostings', summary: 'Ofertas guardadas, de la última cargada a la primera' })
  @ApiOkResponse({ type: [JobPostingSummaryDto] })
  list(@CurrentAccount() accountId: string): Promise<JobPostingSummaryDto[]> {
    return this.jobPostings.list(accountId);
  }

  @Get(':id')
  @ApiOperation({ operationId: 'getJobPosting', summary: 'Una oferta con su texto original' })
  @ApiOkResponse({ type: JobPostingDto })
  find(@CurrentAccount() accountId: string, @IdParam() id: string): Promise<JobPostingDto> {
    return this.jobPostings.find(accountId, id);
  }

  @Patch(':id')
  @ApiOperation({
    operationId: 'updateJobPosting',
    summary: 'Corrige los datos de una oferta que se mandan; los demás y el texto no cambian',
  })
  @ApiOkResponse({ type: JobPostingDto })
  update(
    @CurrentAccount() accountId: string,
    @IdParam() id: string,
    @Body() body: UpdateJobPostingDto,
  ): Promise<JobPostingDto> {
    return this.jobPostings.update(accountId, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ operationId: 'deleteJobPosting', summary: 'Borra una oferta' })
  @ApiNoContentResponse()
  delete(@CurrentAccount() accountId: string, @IdParam() id: string): Promise<void> {
    return this.jobPostings.delete(accountId, id);
  }
}
