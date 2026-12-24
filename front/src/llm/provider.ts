import type { LlmProvider, LlmSettings } from '@/api/client';
import type { ProblemCode } from '@/api/problem';

export const LLM_SETTINGS_PATH = '/account/llm';
export const CHATGPT_USAGE_URL = 'https://chatgpt.com/settings/usage';

export const PROVIDER_NAMES: Record<LlmProvider, string> = { anthropic: 'Claude', openai: 'ChatGPT' };

/** «Claude · modelo», salvo que el nombre del modelo ya empiece con el del proveedor. */
export function llmName({ provider, model }: Pick<LlmSettings, 'provider' | 'model'>): string {
  const name = PROVIDER_NAMES[provider];
  return model.name.startsWith(name) ? model.name : `${name} · ${model.name}`;
}

/** Lo que resuelve un problema con el plan de ChatGPT. Los demás se resuelven volviendo a intentar. */
export type PlanFix = 'reconnect' | 'manage_usage' | 'change_account';

const PLAN_FIXES: Partial<Record<ProblemCode, PlanFix>> = {
  llm_session_expired: 'reconnect',
  llm_plan_permission_denied: 'reconnect',
  llm_plan_quota_exceeded: 'manage_usage',
  llm_plan_not_eligible: 'change_account',
};

export const planFix = (code: ProblemCode | null | undefined) => (code ? PLAN_FIXES[code] : undefined);
