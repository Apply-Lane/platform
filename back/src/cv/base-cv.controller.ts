import { Body, Controller, Delete, Get, HttpCode, Patch, Post, Put } from '@nestjs/common';
import { ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentAccount } from '../account/index.js';
import { IdParam } from '../validation/index.js';
import {
  BaseCvDto,
  BaseCvSummaryDto,
  CreateBaseCvDto,
  DuplicateBaseCvDto,
  SaveCvContentDto,
  SavedCvContentDto,
  UpdateBaseCvDto,
} from './base-cv.dto.js';
import { BaseCvService } from './base-cv.service.js';

@ApiTags('base-cvs')
@Controller('base-cvs')
export class BaseCvController {
  constructor(private readonly baseCvs: BaseCvService) {}

  @Post()
  @ApiOperation({ operationId: 'createBaseCv', summary: 'Crea un CV base con el contenido vacío' })
  @ApiCreatedResponse({ type: BaseCvDto })
  create(@CurrentAccount() accountId: string, @Body() body: CreateBaseCvDto): Promise<BaseCvDto> {
    return this.baseCvs.create(accountId, body);
  }

  @Get()
  @ApiOperation({ operationId: 'listBaseCvs', summary: 'CVs base, del último editado al primero' })
  @ApiOkResponse({ type: [BaseCvSummaryDto] })
  list(@CurrentAccount() accountId: string): Promise<BaseCvSummaryDto[]> {
    return this.baseCvs.list(accountId);
  }

  @Get(':id')
  @ApiOperation({ operationId: 'getBaseCv', summary: 'Un CV base con su contenido' })
  @ApiOkResponse({ type: BaseCvDto })
  find(@CurrentAccount() accountId: string, @IdParam() id: string): Promise<BaseCvDto> {
    return this.baseCvs.find(accountId, id);
  }

  @Patch(':id')
  @ApiOperation({
    operationId: 'updateBaseCv',
    summary: 'Cambia el nombre, el idioma o los dos; el contenido no cambia',
  })
  @ApiOkResponse({ type: BaseCvSummaryDto })
  update(
    @CurrentAccount() accountId: string,
    @IdParam() id: string,
    @Body() body: UpdateBaseCvDto,
  ): Promise<BaseCvSummaryDto> {
    return this.baseCvs.update(accountId, id, body);
  }

  @Post(':id/duplicate')
  @ApiOperation({
    operationId: 'duplicateBaseCv',
    summary: 'Crea otro CV base con el mismo contenido; sus elementos reciben ids nuevos',
  })
  @ApiCreatedResponse({ type: BaseCvSummaryDto })
  duplicate(
    @CurrentAccount() accountId: string,
    @IdParam() id: string,
    @Body() body: DuplicateBaseCvDto,
  ): Promise<BaseCvSummaryDto> {
    return this.baseCvs.duplicate(accountId, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ operationId: 'deleteBaseCv', summary: 'Borra un CV base con sus exportaciones' })
  @ApiNoContentResponse()
  delete(@CurrentAccount() accountId: string, @IdParam() id: string): Promise<void> {
    return this.baseCvs.delete(accountId, id);
  }

  @Put(':id/content')
  @ApiOperation({
    operationId: 'saveBaseCvContent',
    summary: 'Guarda el contenido si nadie lo cambió desde que se leyó',
  })
  @ApiOkResponse({ type: SavedCvContentDto })
  saveContent(
    @CurrentAccount() accountId: string,
    @IdParam() id: string,
    @Body() body: SaveCvContentDto,
  ): Promise<SavedCvContentDto> {
    return this.baseCvs.saveContent(accountId, id, body);
  }
}
