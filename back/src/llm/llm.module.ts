import { Module } from '@nestjs/common';
import { AnthropicAdapter } from './anthropic.adapter.js';
import { CredentialCipher } from './credential-cipher.js';
import { LlmClient } from './llm-client.js';
import { LlmSettingsController } from './llm-settings.controller.js';
import { LlmSettingsService } from './llm-settings.service.js';
import { LlmSettingsStore } from './llm-settings.store.js';
import { MasterKey } from './master-key.js';
import { ProviderLlmClient } from './provider-llm-client.js';

@Module({
  controllers: [LlmSettingsController],
  providers: [
    AnthropicAdapter,
    CredentialCipher,
    LlmSettingsService,
    LlmSettingsStore,
    MasterKey,
    { provide: LlmClient, useClass: ProviderLlmClient },
  ],
  exports: [LlmClient],
})
export class LlmModule {}
