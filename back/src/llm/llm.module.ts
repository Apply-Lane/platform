import { Module } from '@nestjs/common';
import { AnthropicAdapter } from './anthropic.adapter.js';
import { ChatGptConnectionStore } from './chatgpt/chatgpt-connection.store.js';
import { ChatGptLogin } from './chatgpt/chatgpt-login.service.js';
import { ChatGptSessions } from './chatgpt/chatgpt-sessions.js';
import { ChatGptAdapter } from './chatgpt/chatgpt.adapter.js';
import { ChatGptController } from './chatgpt/chatgpt.controller.js';
import { OpenAiAuth } from './chatgpt/openai-auth.js';
import { CredentialCipher } from './credential-cipher.js';
import { LlmClient } from './llm-client.js';
import { LlmSettingsController } from './llm-settings.controller.js';
import { LlmSettingsService } from './llm-settings.service.js';
import { LlmSettingsStore } from './llm-settings.store.js';
import { MasterKey } from './master-key.js';
import { ProviderLlmClient } from './provider-llm-client.js';

@Module({
  controllers: [LlmSettingsController, ChatGptController],
  providers: [
    AnthropicAdapter,
    ChatGptAdapter,
    ChatGptConnectionStore,
    ChatGptLogin,
    ChatGptSessions,
    CredentialCipher,
    LlmSettingsService,
    LlmSettingsStore,
    MasterKey,
    OpenAiAuth,
    { provide: LlmClient, useClass: ProviderLlmClient },
  ],
  exports: [LlmClient],
})
export class LlmModule {}
