'use server';

import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import type { JobPosting, JobPostingChange, Language } from '@/api/client';
import type { ActionResult } from '@/api/result';
import { serverApi, toResult } from '@/api/server';
import { field } from '@/forms/form-data';

const DELETED = 'Esta oferta ya no existe: se borró en otra pestaña. Copiá lo que quieras conservar.';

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

export async function updateJobPosting(id: string, change: JobPostingChange): Promise<ActionResult<JobPosting>> {
  const result = await toResult(
    serverApi().PATCH('/api/job-postings/{id}', { params: { path: { id } }, body: change }),
  );
  if (result.ok) refresh();
  // Sin refrescar: la página pasaría a ser «no encontrada» y se perdería lo escrito.
  else if (result.error.code === 'not_found') return { ok: false, error: { ...result.error, message: DELETED } };
  return result;
}

/** Si ya no existía, otra pestaña la borró antes: es lo que se pidió. */
export async function deleteJobPosting(id: string): Promise<ActionResult<unknown>> {
  const result = await toResult(serverApi().DELETE('/api/job-postings/{id}', { params: { path: { id } } }));
  if (!result.ok && result.error.code !== 'not_found') return result;
  refresh();
  redirect('/job-postings');
}
