'use server';

import { refresh } from 'next/cache';
import type { ChatGptDisconnected, LlmCheck, LlmProvider, SavedLlmSettings } from '@/api/client';
import type { ProblemCode } from '@/api/problem';
import type { ActionResult } from '@/api/result';
import { serverApi, toResult } from '@/api/server';
import { field } from '@/forms/form-data';

const STALE: (ProblemCode | null)[] = ['llm_settings_changed', 'llm_session_expired'];

export async function checkLlm(form: FormData): Promise<ActionResult<LlmCheck>> {
  const result = await toResult(
    serverApi().POST('/api/llm/check', {
      body: { ...connection(form), model: field(form, 'model') || undefined },
    }),
  );
  if (result.ok) refresh();
  return result;
}

export async function saveLlmSettings(form: FormData): Promise<ActionResult<SavedLlmSettings>> {
  const result = await toResult(
    serverApi().PUT('/api/llm/settings', { body: { ...connection(form), model: field(form, 'model') } }),
  );
  // Si cambió en otra pestaña, lo que muestra esta quedó viejo.
  if (result.ok || STALE.includes(result.error.code)) refresh();
  return result;
}

export async function deleteLlmSettings(): Promise<ActionResult<unknown>> {
  const result = await toResult(serverApi().DELETE('/api/llm/settings'));
  if (result.ok) refresh();
  return result;
}

export async function disconnectChatGpt(): Promise<ActionResult<ChatGptDisconnected>> {
  const result = await toResult(serverApi().DELETE('/api/llm/chatgpt'));
  if (result.ok) refresh();
  return result;
}

export async function cancelChatGptLogin(): Promise<ActionResult<unknown>> {
  const result = await toResult(serverApi().DELETE('/api/llm/chatgpt/login'));
  if (result.ok) refresh();
  return result;
}

function connection(form: FormData) {
  return { provider: field(form, 'provider') as LlmProvider, apiKey: field(form, 'apiKey') || undefined };
}
