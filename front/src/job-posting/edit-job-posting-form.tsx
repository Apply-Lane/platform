'use client';

import { useImperativeHandle, useRef, useState, type Ref } from 'react';
import type { JobPosting, JobPostingChange } from '@/api/client';
import type { ActionResult } from '@/api/result';
import { UnsavedChangesGuard } from '@/forms/unsaved-changes-guard';
import { useActionForm } from '@/forms/use-action-form';
import { Button } from '@/ui/button';
import { InlineError } from '@/ui/inline-error';
import { JobPostingFields, LEAVE_TEXT } from './job-posting-fields';
import { changedFields, changeOf, readValues, valuesOf } from './job-posting-form-data';

export interface JobPostingDraft {
  unsaved: () => boolean;
}

/** Manda solo lo que cambió: lo demás lo pudo corregir otra pestaña. */
export function EditJobPostingForm({
  jobPosting,
  action,
  onSaved,
  ref,
}: {
  jobPosting: JobPosting;
  action: (change: JobPostingChange) => Promise<ActionResult<JobPosting>>;
  /** No queda nada sin guardar. */
  onSaved?: () => void;
  ref?: Ref<JobPostingDraft>;
}) {
  const element = useRef<HTMLFormElement>(null);
  /** Lo guardado, hasta donde sabe este formulario. */
  const known = useRef(valuesOf(jobPosting));
  const sent = useRef(valuesOf(jobPosting));
  const [saved, setSaved] = useState(false);
  const current = () => readValues(new FormData(element.current!));
  const unsaved = () => changedFields(known.current, current()).length > 0;
  useImperativeHandle(ref, () => ({ unsaved }));

  const form = useActionForm(
    (data) => {
      sent.current = readValues(data);
      return action(changeOf(known.current, sent.current));
    },
    {
      onSuccess: (updated) => {
        const now = current();
        known.current = valuesOf(updated);
        for (const name of changedFields(now, known.current)) {
          // Lo que se escribió mientras se guardaba queda, y sin guardar.
          if (now[name] !== sent.current[name]) continue;
          (element.current!.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement).value =
            known.current[name];
        }
        const complete = !unsaved();
        setSaved(complete);
        if (complete) onSaved?.();
      },
    },
  );

  return (
    <>
      <form
        ref={element}
        onSubmit={form.onSubmit}
        onChange={() => setSaved(false)}
        noValidate
        aria-labelledby="job-posting-data"
        className="flex flex-col gap-200 card"
      >
        <h2 id="job-posting-data" className="title-2 text-text-primary">
          Datos de la oferta
        </h2>
        <JobPostingFields form={form} jobPosting={jobPosting} />
        <div className="flex flex-wrap items-center gap-x-200 gap-y-100">
          <Button type="submit" variant="secondary" aria-disabled={form.pending}>
            {form.pending ? 'Guardando cambios' : 'Guardar cambios'}
          </Button>
          <p role="status" className="body-6 text-text-tertiary">
            {saved && !form.pending && !form.error && 'Cambios guardados.'}
          </p>
          <InlineError>{form.error?.message}</InlineError>
        </div>
      </form>
      <UnsavedChangesGuard unsaved={unsaved} text={LEAVE_TEXT} />
    </>
  );
}
