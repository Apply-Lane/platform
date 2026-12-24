import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentAccount } from '../account/index.js';
import { ProblemException } from '../problem/index.js';
import { CreateJobPostingDto, JobPostingDto, JobPostingSummaryDto, UpdateJobPostingDto } from './job-posting.dto.js';
import { JobPostingService } from './job-posting.service.js';

const Id = () => Param('id', new ParseUUIDPipe({ exceptionFactory: () => new ProblemException('not_found') }));

@ApiTags('job-postings')
@Controller('job-postings')
export class JobPostingController {
  constructor(private readonly jobPostings: JobPostingService) {}

  @Post()
  @ApiOperation({ operationId: 'createJobPosting', summary: 'Guarda una oferta' })
  @ApiCreatedResponse({ type: JobPostingDto })
  create(@CurrentAccount() accountId: string, @Body() body: CreateJobPostingDto): Promise<JobPostingDto> {
    return this.jobPostings.create(accountId, body);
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
  find(@CurrentAccount() accountId: string, @Id() id: string): Promise<JobPostingDto> {
    return this.jobPostings.find(accountId, id);
  }

  @Put(':id')
  @ApiOperation({ operationId: 'updateJobPosting', summary: 'Corrige los datos de una oferta; el texto no cambia' })
  @ApiOkResponse({ type: JobPostingDto })
  update(
    @CurrentAccount() accountId: string,
    @Id() id: string,
    @Body() body: UpdateJobPostingDto,
  ): Promise<JobPostingDto> {
    return this.jobPostings.update(accountId, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ operationId: 'deleteJobPosting', summary: 'Borra una oferta' })
  @ApiNoContentResponse()
  delete(@CurrentAccount() accountId: string, @Id() id: string): Promise<void> {
    return this.jobPostings.delete(accountId, id);
  }
}
