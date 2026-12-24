'use server';

import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import type { BaseCv, Language } from '@/api/client';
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
  redirect(`/cvs-base/${result.data.id}`);
}
