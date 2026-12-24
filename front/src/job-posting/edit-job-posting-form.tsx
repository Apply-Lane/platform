'use client';

import { useState } from 'react';
import type { JobPosting } from '@/api/client';
import type { FormAction } from '@/api/result';
import { useActionForm } from '@/forms/use-action-form';
import { Button } from '@/ui/button';
import { InlineError } from '@/ui/inline-error';
import { JobPostingFields } from './job-posting-fields';

export function EditJobPostingForm({ jobPosting, action }: { jobPosting: JobPosting; action: FormAction<JobPosting> }) {
  const [saved, setSaved] = useState(false);
  const form = useActionForm(action, { onSuccess: () => setSaved(true) });

  return (
    <form
      onSubmit={form.onSubmit}
      onChange={() => setSaved(false)}
      noValidate
      aria-labelledby="job-posting-data"
      className="flex flex-col gap-200 rounded-r16 border border-border-primary bg-surface-primary p-300"
    >
      <h2 id="job-posting-data" className="title-2 text-text-primary">
        Datos de la oferta
      </h2>
      <JobPostingFields form={form} jobPosting={jobPosting} />
      <div className="flex items-center gap-200">
        <Button type="submit" variant="secondary" disabled={form.pending}>
          {form.pending ? 'Guardando cambios' : 'Guardar cambios'}
        </Button>
        <p role="status" className="body-6 text-text-tertiary">
          {saved && !form.pending && !form.error && 'Cambios guardados.'}
        </p>
        <InlineError>{form.error?.message}</InlineError>
      </div>
    </form>
  );
}
