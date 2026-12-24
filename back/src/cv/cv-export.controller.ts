import { Body, Controller, Get, Post, StreamableFile } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentAccount } from '../account/index.js';
import { IdParam } from '../validation/index.js';
import { CvExportDto, ExportCvDto } from './cv-export.dto.js';
import { CvExportService } from './cv-export.service.js';
import { attachment } from './export-file-name.js';

const PDF = 'application/pdf';

@ApiTags('cv-exports')
@Controller()
export class CvExportController {
  constructor(private readonly exports: CvExportService) {}

  @Post('base-cvs/:id/exports')
  @ApiOperation({
    operationId: 'exportBaseCv',
    summary: 'Exporta un CV base a PDF. Si esa revisión ya se exportó, devuelve la misma exportación',
  })
  @ApiCreatedResponse({ type: CvExportDto })
  create(
    @CurrentAccount() accountId: string,
    @IdParam() id: string,
    @Body() { revision }: ExportCvDto,
  ): Promise<CvExportDto> {
    return this.exports.exportBase(accountId, id, revision);
  }

  @Get('cv-exports/:id/pdf')
  @ApiOperation({ operationId: 'downloadCvExport', summary: 'El PDF de una exportación, tal cual se guardó' })
  @ApiOkResponse({ content: { [PDF]: { schema: { type: 'string', format: 'binary' } } } })
  async download(@CurrentAccount() accountId: string, @IdParam() id: string): Promise<StreamableFile> {
    const { pdf, fileName } = await this.exports.findFile(accountId, id);
    return new StreamableFile(pdf, { type: PDF, disposition: attachment(fileName) });
  }
}
