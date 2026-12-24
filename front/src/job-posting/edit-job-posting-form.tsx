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
  // Con otro `defaultValue`, React borraría una fecha a medio escribir: lo nuevo lo escribe `show`.
  const [opened] = useState(jobPosting);
  /** Lo guardado, hasta donde sabe este formulario. */
  const known = useRef(valuesOf(jobPosting));
  const sent = useRef(valuesOf(jobPosting));
  const [saved, setSaved] = useState(false);
  const current = () => readValues(new FormData(element.current!));
  const unsaved = () => changedFields(known.current, current()).length > 0;
  useImperativeHandle(ref, () => ({ unsaved }));

  /** Lo guardado va a los campos que siguen como en `before`: lo escrito después queda, y sin guardar. */
  function show(latest: JobPostingValues, before: JobPostingValues) {
    const now = current();
    const next = { ...latest };
    for (const name of changedFields(now, latest)) {
      const input = element.current!.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement;
      // Una fecha a medio escribir tiene `value` vacío. Como si no hubiera llegado otra: guardar la borraría.
      if (input.validity.badInput) next[name] = known.current[name];
      else if (now[name] === before[name]) input.value = latest[name];
    }
    known.current = next;
  }
  const update = useEffectEvent((latest: JobPostingValues) => show(latest, known.current));
  useLayoutEffect(() => update(valuesOf(jobPosting)), [jobPosting]);

  const form = useActionForm(
    (data) => {
      sent.current = readValues(data);
      return action(jobPostingChange(known.current, sent.current));
    },
    {
      onSuccess: (updated) => {
        show(valuesOf(updated), sent.current);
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
        <JobPostingFields form={form} jobPosting={opened} />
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
