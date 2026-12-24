'use server';

import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import type { JobPosting, Language } from '@/api/client';
import type { ActionResult } from '@/api/result';
import { serverApi, toResult } from '@/api/server';
import { field } from '@/forms/form-data';

export async function createJobPosting(form: FormData): Promise<ActionResult<JobPosting>> {
  const result = await toResult(
    serverApi().POST('/api/job-postings', {
      body: {
        company: field(form, 'company'),
        role: field(form, 'role'),
        location: field(form, 'location') || null,
        // El navegador manda los saltos de línea de un formulario como CRLF.
        text: field(form, 'text').replaceAll('\r\n', '\n'),
        publishedOn: field(form, 'publishedOn') || null,
        language: (field(form, 'language') as Language) || undefined,
      },
    }),
  );
  if (!result.ok) return result;
  refresh();
  redirect(`/job-postings/${result.data.id}`);
}

export async function updateJobPosting(id: string, form: FormData): Promise<ActionResult<JobPosting>> {
  const result = await toResult(
    serverApi().PUT('/api/job-postings/{id}', {
      params: { path: { id } },
      body: {
        company: field(form, 'company'),
        role: field(form, 'role'),
        location: field(form, 'location') || null,
        publishedOn: field(form, 'publishedOn') || null,
        language: field(form, 'language') as Language,
      },
    }),
  );
  if (result.ok) refresh();
  return result;
}

export async function deleteJobPosting(id: string): Promise<ActionResult<unknown>> {
  const result = await toResult(serverApi().DELETE('/api/job-postings/{id}', { params: { path: { id } } }));
  if (!result.ok) return result;
  refresh();
  redirect('/job-postings');
}
