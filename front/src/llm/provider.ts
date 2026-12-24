import type { LlmProvider, LlmSettings } from '@/api/client';

export const LLM_SETTINGS_PATH = '/account/llm';

export const PROVIDER_NAMES: Record<LlmProvider, string> = { anthropic: 'Claude' };

/** «Claude · modelo», salvo que el nombre del modelo ya empiece con el del proveedor. */
export function llmName({ provider, model }: Pick<LlmSettings, 'provider' | 'model'>): string {
  const name = PROVIDER_NAMES[provider];
  return model.name.startsWith(name) ? model.name : `${name} · ${model.name}`;
}
