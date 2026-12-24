'use client';

import type { JobPosting } from '@/api/client';
import type { FormAction } from '@/api/result';
import { TextAreaField } from '@/forms/fields';
import { useActionForm } from '@/forms/use-action-form';
import { Button } from '@/ui/button';
import { InlineError } from '@/ui/inline-error';
import { JobPostingFields } from './job-posting-fields';

export function CreateJobPostingForm({ action }: { action: FormAction<JobPosting> }) {
  const form = useActionForm(action);

  return (
    <form onSubmit={form.onSubmit} noValidate className="flex flex-col gap-200 card">
      <JobPostingFields form={form} />
      <TextAreaField
        form={form}
        name="text"
        label="Texto de la oferta"
        help="Hasta 50.000 caracteres. Se guarda tal como lo pegues."
        rows={15}
      />
      <div className="flex flex-wrap items-center gap-x-200 gap-y-100">
        <Button type="submit" disabled={form.pending}>
          {form.pending ? 'Guardando oferta' : 'Guardar oferta'}
        </Button>
        <InlineError>{form.error?.message}</InlineError>
      </div>
    </form>
  );
}
