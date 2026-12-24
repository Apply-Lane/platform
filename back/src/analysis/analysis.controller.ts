import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentAccount } from '../account/index.js';
import { IdParam } from '../validation/index.js';
import { AnalysisDto, AnalysisSummaryDto, CreateAnalysisDto } from './analysis.dto.js';
import { AnalysisService } from './analysis.service.js';

@ApiTags('analyses')
@Controller()
export class AnalysisController {
  constructor(private readonly analyses: AnalysisService) {}

  @Post('job-postings/:jobPostingId/analyses')
  @ApiOperation({
    operationId: 'createAnalysis',
    summary: 'Analiza una oferta contra un CV base y guarda el resultado',
  })
  @ApiCreatedResponse({ type: AnalysisDto })
  create(
    @CurrentAccount() accountId: string,
    @IdParam('jobPostingId') jobPostingId: string,
    @Body() body: CreateAnalysisDto,
  ): Promise<AnalysisDto> {
    return this.analyses.create(accountId, jobPostingId, body);
  }

  @Get('job-postings/:jobPostingId/analyses')
  @ApiOperation({ operationId: 'listAnalyses', summary: 'Análisis de una oferta, del último al primero' })
  @ApiOkResponse({ type: [AnalysisSummaryDto] })
  list(
    @CurrentAccount() accountId: string,
    @IdParam('jobPostingId') jobPostingId: string,
  ): Promise<AnalysisSummaryDto[]> {
    return this.analyses.list(accountId, jobPostingId);
  }

  @Get('job-postings/:jobPostingId/analyses/:id')
  @ApiOperation({ operationId: 'getAnalysis', summary: 'Un análisis, como se guardó' })
  @ApiOkResponse({ type: AnalysisDto })
  find(
    @CurrentAccount() accountId: string,
    @IdParam('jobPostingId') jobPostingId: string,
    @IdParam() id: string,
  ): Promise<AnalysisDto> {
    return this.analyses.find(accountId, jobPostingId, id);
  }

  @Get('analyses/latest')
  @ApiOperation({ operationId: 'listLatestAnalyses', summary: 'El último análisis de cada oferta que tiene alguno' })
  @ApiOkResponse({ type: [AnalysisSummaryDto] })
  listLatest(@CurrentAccount() accountId: string): Promise<AnalysisSummaryDto[]> {
    return this.analyses.listLatest(accountId);
  }
}
