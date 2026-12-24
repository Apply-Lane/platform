'use server';

import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import type { Analysis } from '@/api/client';
import type { ActionResult } from '@/api/result';
import { serverApi, toResult } from '@/api/server';
import { field } from '@/forms/form-data';
import { analysisPath } from './paths';

export async function createAnalysis(jobPostingId: string, form: FormData): Promise<ActionResult<Analysis>> {
  const result = await toResult(
    serverApi().POST('/api/job-postings/{jobPostingId}/analyses', {
      params: { path: { jobPostingId } },
      body: { cvId: field(form, 'cvId'), today: field(form, 'today') },
    }),
  );
  if (!result.ok) return result;
  refresh();
  redirect(analysisPath(result.data));
}
