'use server';

import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import type { BaseCv, CvContent, Language, SavedCvContent } from '@/api/client';
import type { ActionResult } from '@/api/result';
import { serverApi, toResult } from '@/api/server';
import { field } from '@/forms/form-data';

export async function createBaseCv(form: FormData): Promise<ActionResult<BaseCv>> {
  const result = await toResult(
    serverApi().POST('/api/base-cvs', {
      body: { name: field(form, 'name'), language: field(form, 'language') as Language },
    }),
  );
  if (!result.ok) return result;
  refresh();
  redirect(`/base-cvs/${result.data.id}`);
}

const SAVE_TIMEOUT_MS = 10_000;

/** Sin `refresh()`: el editor ya tiene el documento (docs/guias/guardado-automatico.md). */
export async function saveBaseCvContent(
  id: string,
  { revision, content }: { revision: number; content: CvContent },
): Promise<ActionResult<SavedCvContent>> {
  return toResult(
    serverApi().PUT('/api/base-cvs/{id}/content', {
      params: { path: { id } },
      body: { revision, content },
      signal: AbortSignal.timeout(SAVE_TIMEOUT_MS),
    }),
  );
}
