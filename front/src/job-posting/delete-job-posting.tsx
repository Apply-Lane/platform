'use client';

import { useRef } from 'react';
import type { JobPosting } from '@/api/client';
import type { FormAction } from '@/api/result';
import { useActionForm } from '@/forms/use-action-form';
import { Button } from '@/ui/button';
import { InlineError } from '@/ui/inline-error';

export function DeleteJobPosting({
  jobPosting: { role, company },
  action,
}: {
  jobPosting: Pick<JobPosting, 'role' | 'company'>;
  action: FormAction<unknown>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useActionForm(action);

  return (
    <>
      <Button variant="secondary" onClick={() => dialog.current?.showModal()}>
        Borrar oferta
      </Button>
      <dialog
        ref={dialog}
        aria-labelledby="delete-title"
        aria-describedby="delete-text"
        className="m-auto w-[calc(100%-2*var(--space-200))] max-w-[560px] rounded-r24 p-300 text-text-primary glass backdrop:bg-surface-base/60"
      >
        <form onSubmit={form.onSubmit} className="flex flex-col gap-300">
          <div className="flex flex-col gap-75 wrap-break-word">
            <h2 id="delete-title" className="heading-6">
              ¿Borrar «{role}» de {company}?
            </h2>
            <p id="delete-text" className="body-6 text-text-secondary">
              Se borran los datos y el texto de la oferta. No se puede deshacer.
            </p>
          </div>
          <InlineError>{form.error?.message}</InlineError>
          <div className="flex flex-wrap justify-end gap-75">
            <Button variant="secondary" autoFocus onClick={() => dialog.current?.close()}>
              Cancelar
            </Button>
            <Button type="submit" variant="danger" disabled={form.pending}>
              {form.pending ? 'Borrando oferta' : 'Borrar oferta'}
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
