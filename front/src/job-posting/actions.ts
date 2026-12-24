'use server';

import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import type { JobPosting, Language } from '@/api/client';
import type { ActionResult } from '@/api/result';
import { serverApi, toResult } from '@/api/server';

export async function createJobPosting(form: FormData): Promise<ActionResult<JobPosting>> {
  const result = await toResult(
    serverApi().POST('/api/job-postings', {
      body: {
        company: field(form, 'company'),
        role: field(form, 'role'),
        // El navegador manda los saltos de línea de un formulario como CRLF.
        text: field(form, 'text').replaceAll('\r\n', '\n'),
        publishedOn: field(form, 'publishedOn') || null,
        language: (field(form, 'language') as Language) || undefined,
      },
    }),
  );
  if (!result.ok) return result;
  refresh();
  redirect(`/ofertas/${result.data.id}`);
}

export async function updateJobPosting(id: string, form: FormData): Promise<ActionResult<JobPosting>> {
  const result = await toResult(
    serverApi().PUT('/api/job-postings/{id}', {
      params: { path: { id } },
      body: {
        company: field(form, 'company'),
        role: field(form, 'role'),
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
  redirect('/ofertas');
}

function field(form: FormData, name: string): string {
  return String(form.get(name) ?? '');
}
