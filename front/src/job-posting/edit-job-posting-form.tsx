'use client';

import { useEffectEvent, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from 'react';
import type { JobPosting, JobPostingChange } from '@/api/client';
import type { ActionResult } from '@/api/result';
import { UnsavedChangesGuard } from '@/forms/unsaved-changes-guard';
import { useActionForm } from '@/forms/use-action-form';
import { Button } from '@/ui/button';
import { InlineError } from '@/ui/inline-error';
import { JobPostingFields, LEAVE_TEXT } from './job-posting-fields';
import { changedFields, jobPostingChange, readValues, valuesOf, type JobPostingValues } from './job-posting-form-data';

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

  const write = (name: keyof JobPostingValues, value: string) => {
    (element.current!.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement).value = value;
  };

  /** Lo que la página trajo de nuevo va a los campos que la persona no tocó: lo escrito queda, y sin guardar. */
  const update = useEffectEvent((latest: JobPostingValues) => {
    const now = current();
    for (const name of changedFields(known.current, latest))
      if (now[name] === known.current[name]) write(name, latest[name]);
    known.current = latest;
  });
  useLayoutEffect(() => update(valuesOf(jobPosting)), [jobPosting]);

  const form = useActionForm(
    (data) => {
      sent.current = readValues(data);
      return action(jobPostingChange(known.current, sent.current));
    },
    {
      onSuccess: (updated) => {
        const now = current();
        known.current = valuesOf(updated);
        for (const name of changedFields(now, known.current)) {
          // Lo que se escribió mientras se guardaba queda, y sin guardar.
          if (now[name] === sent.current[name]) write(name, known.current[name]);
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
          <Button type="submit" variant="secondary" busy={form.pending}>
            {form.pending ? 'Guardando cambios' : 'Guardar cambios'}
          </Button>
          <p role="status" className="body-6 text-text-tertiary">
            {saved && !form.pending && !form.error && 'Cambios guardados.'}
          </p>
          <InlineError>{form.error?.message}</InlineError>
        </div>
      </form>
      <UnsavedChangesGuard unsaved={unsaved} saving={form.pending} text={LEAVE_TEXT} />
    </>
  );
}
