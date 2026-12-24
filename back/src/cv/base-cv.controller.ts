import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentAccount } from '../account/index.js';
import { IdParam } from '../validation/index.js';
import { BaseCvDto, BaseCvSummaryDto, CreateBaseCvDto } from './base-cv.dto.js';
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
}
