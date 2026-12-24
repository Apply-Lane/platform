import { Body, Controller, Get, Header, HttpCode, Post } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CvPreviewDto, PreviewCvDto } from './cv-preview.dto.js';
import { renderCvBody, renderCvHead } from './template/index.js';

@ApiTags('cv-preview')
@Controller('cv-preview')
export class CvPreviewController {
  @Get()
  @Header('Content-Type', 'text/html; charset=utf-8')
  @ApiOperation({
    operationId: 'getCvPreviewShell',
    summary: 'La cáscara del papel: estilos y tipografía, sin contenido',
  })
  @ApiOkResponse({ content: { 'text/html': { schema: { type: 'string' } } } })
  shell(): string {
    return `<!doctype html><html><head>${renderCvHead()}</head><body></body></html>`;
  }

  @Post()
  @HttpCode(200)
  @ApiOperation({ operationId: 'previewCv', summary: 'El cuerpo del papel de un documento sin guardar' })
  @ApiOkResponse({ type: CvPreviewDto })
  body(@Body() { content, language }: PreviewCvDto): CvPreviewDto {
    return { html: renderCvBody(content, language) };
  }
}
