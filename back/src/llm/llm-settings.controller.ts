import { Body, Controller, Delete, Get, HttpCode, Post, Put } from '@nestjs/common';
import { ApiNoContentResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentAccount } from '../account/index.js';
import { CheckLlmDto, LlmCheckDto, LlmStatusDto, SavedLlmSettingsDto, SaveLlmSettingsDto } from './llm-settings.dto.js';
import { LlmSettingsService } from './llm-settings.service.js';

@ApiTags('llm')
@Controller('llm')
export class LlmSettingsController {
  constructor(private readonly settings: LlmSettingsService) {}

  @Get('settings')
  @ApiOperation({ operationId: 'getLlmSettings', summary: 'El LLM configurado, con la API key enmascarada' })
  @ApiOkResponse({ type: LlmStatusDto })
  async find(@CurrentAccount() accountId: string): Promise<LlmStatusDto> {
    return { settings: await this.settings.find(accountId) };
  }

  @Put('settings')
  @ApiOperation({ operationId: 'saveLlmSettings', summary: 'Guarda la configuración del LLM y la prueba' })
  @ApiOkResponse({ type: SavedLlmSettingsDto })
  save(@CurrentAccount() accountId: string, @Body() body: SaveLlmSettingsDto): Promise<SavedLlmSettingsDto> {
    return this.settings.save(accountId, body);
  }

  @Delete('settings')
  @HttpCode(204)
  @ApiOperation({ operationId: 'deleteLlmSettings', summary: 'Borra la configuración del LLM y su credencial' })
  @ApiNoContentResponse()
  delete(@CurrentAccount() accountId: string): Promise<void> {
    return this.settings.delete(accountId);
  }

  @Post('check')
  @HttpCode(200)
  @ApiOperation({ operationId: 'checkLlm', summary: 'Prueba una configuración sin guardarla' })
  @ApiOkResponse({ type: LlmCheckDto })
  check(@CurrentAccount() accountId: string, @Body() body: CheckLlmDto): Promise<LlmCheckDto> {
    return this.settings.check(accountId, body);
  }
}
