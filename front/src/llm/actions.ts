'use server';

import { refresh } from 'next/cache';
import type { LlmCheck, LlmProvider, LlmStatus } from '@/api/client';
import type { ActionResult } from '@/api/result';
import { serverApi, toResult } from '@/api/server';
import { field } from '@/forms/form-data';

export async function checkLlm(form: FormData): Promise<ActionResult<LlmCheck>> {
  const result = await toResult(
    serverApi().POST('/api/llm/check', {
      body: { ...connection(form), model: field(form, 'model') || undefined },
    }),
  );
  if (result.ok) refresh();
  return result;
}

export async function saveLlmSettings(form: FormData): Promise<ActionResult<LlmStatus>> {
  const result = await toResult(
    serverApi().PUT('/api/llm/settings', { body: { ...connection(form), model: field(form, 'model') } }),
  );
  // Si cambió en otra pestaña, lo que muestra esta quedó viejo.
  if (result.ok || result.error.code === 'llm_settings_changed') refresh();
  return result;
}

export async function deleteLlmSettings(): Promise<ActionResult<unknown>> {
  const result = await toResult(serverApi().DELETE('/api/llm/settings'));
  if (result.ok) refresh();
  return result;
}

function connection(form: FormData) {
  return { provider: field(form, 'provider') as LlmProvider, apiKey: field(form, 'apiKey') || undefined };
}
