// PROTOTYPE (spike S5, #11): throwaway, not product code.
import { Module } from '@nestjs/common';
import { LlmClient } from './llm-client.js';
import { LlmSettingsStore, ProviderLlmClient } from './provider-llm-client.js';

@Module({
  providers: [LlmSettingsStore, { provide: LlmClient, useClass: ProviderLlmClient }],
  exports: [LlmClient, LlmSettingsStore],
})
export class LlmModule {}

export { LlmClient, LlmError, LLM_ERROR_MESSAGES, type LlmOutput, type LlmRequest, type LlmResult, type LlmSettings, type LlmErrorCode } from './llm-client.js';
export { LlmSettingsStore } from './provider-llm-client.js';
export { FakeLlmClient } from './fake-llm-client.js';
