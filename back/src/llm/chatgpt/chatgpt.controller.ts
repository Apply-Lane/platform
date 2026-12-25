import { Body, Controller, Delete, Get, HttpCode, Post } from '@nestjs/common';
import { ApiNoContentResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentAccount } from '../../account/index.js';
import { ChatGptLogin } from './chatgpt-login.service.js';
import {
  ChatGptCallbackDto,
  ChatGptCallbackOutcomeDto,
  ChatGptDisconnectedDto,
  ChatGptLoginDto,
  ChatGptStatusDto,
  StartChatGptLoginDto,
} from './chatgpt.dto.js';

@ApiTags('llm')
@Controller('llm/chatgpt')
export class ChatGptController {
  constructor(private readonly login: ChatGptLogin) {}

  @Get()
  @ApiOperation({ operationId: 'getChatGptStatus', summary: 'La conexión con la cuenta de ChatGPT, sin sus tokens' })
  @ApiOkResponse({ type: ChatGptStatusDto })
  status(@CurrentAccount() accountId: string): Promise<ChatGptStatusDto> {
    return this.login.status(accountId);
  }

  @Delete()
  @ApiOperation({ operationId: 'disconnectChatGpt', summary: 'Borra los tokens y le pide la baja a OpenAI' })
  @ApiOkResponse({ type: ChatGptDisconnectedDto })
  async disconnect(@CurrentAccount() accountId: string): Promise<ChatGptDisconnectedDto> {
    return { revoked: await this.login.disconnect(accountId) };
  }

  @Post('login')
  @HttpCode(200)
  @ApiOperation({ operationId: 'startChatGptLogin', summary: 'Empieza un inicio de sesión con ChatGPT' })
  @ApiOkResponse({ type: ChatGptLoginDto })
  async start(@CurrentAccount() accountId: string, @Body() body: StartChatGptLoginDto): Promise<ChatGptLoginDto> {
    return { authorizationUrl: await this.login.start(accountId, body) };
  }

  @Delete('login')
  @HttpCode(204)
  @ApiOperation({ operationId: 'cancelChatGptLogin', summary: 'Deja sin efecto el inicio de sesión empezado' })
  @ApiNoContentResponse()
  cancel(@CurrentAccount() accountId: string): Promise<void> {
    return this.login.cancel(accountId);
  }

  @Post('login/callback')
  @HttpCode(200)
  @ApiOperation({ operationId: 'finishChatGptLogin', summary: 'Termina el inicio de sesión con lo que mandó OpenAI' })
  @ApiOkResponse({ type: ChatGptCallbackOutcomeDto })
  async finish(
    @CurrentAccount() accountId: string,
    @Body() body: ChatGptCallbackDto,
  ): Promise<ChatGptCallbackOutcomeDto> {
    return { outcome: await this.login.finish(accountId, body) };
  }
}
