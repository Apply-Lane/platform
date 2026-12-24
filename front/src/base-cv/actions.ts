'use server';

import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import type { BaseCv, BaseCvSummary, Language } from '@/api/client';
import type { ActionResult } from '@/api/result';
import { serverApi, toResult } from '@/api/server';
import { field } from '@/forms/form-data';

export async function createBaseCv(form: FormData): Promise<ActionResult<BaseCv>> {
  const result = await toResult(
    serverApi().POST('/api/base-cvs', {
      body: nameAndLanguage(form),
    }),
  );
  if (!result.ok) return result;
  refresh();
  redirect(`/base-cvs/${result.data.id}`);
}

export async function updateBaseCv(id: string, form: FormData): Promise<ActionResult<BaseCvSummary>> {
  return refreshed(
    await toResult(serverApi().PUT('/api/base-cvs/{id}', { params: { path: { id } }, body: nameAndLanguage(form) })),
  );
}

export async function duplicateBaseCv(id: string, form: FormData): Promise<ActionResult<BaseCvSummary>> {
  return refreshed(
    await toResult(
      serverApi().POST('/api/base-cvs/{id}/duplicate', { params: { path: { id } }, body: nameAndLanguage(form) }),
    ),
  );
}

/** Si ya no existía, otra pestaña lo borró antes: es lo que se pidió. */
export async function deleteBaseCv(id: string): Promise<ActionResult<unknown>> {
  const result = refreshed(await toResult(serverApi().DELETE('/api/base-cvs/{id}', { params: { path: { id } } })));
  return isGone(result) ? { ok: true, data: undefined } : result;
}

/** Con un CV que ya no existe, la lista también cambió. */
function refreshed<T>(result: ActionResult<T>): ActionResult<T> {
  if (result.ok || isGone(result)) refresh();
  return result;
}

const isGone = (result: ActionResult<unknown>) => !result.ok && result.error.code === 'not_found';

function nameAndLanguage(form: FormData) {
  return { name: field(form, 'name'), language: field(form, 'language') as Language };
}
