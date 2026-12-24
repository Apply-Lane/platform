'use client';

import { useState } from 'react';
import type { JobPosting } from '@/api/client';
import type { FormAction } from '@/api/result';
import { DIALOG_TIMEOUT_MS, useActionForm } from '@/forms/use-action-form';
import { Button } from '@/ui/button';
import { ConfirmDialog } from '@/ui/confirm-dialog';

export function DeleteJobPosting({
  jobPosting: { role, company },
  action,
}: {
  jobPosting: Pick<JobPosting, 'role' | 'company'>;
  action: FormAction<unknown>;
}) {
  const [asking, setAsking] = useState(false);
  const form = useActionForm(action, { timeoutMs: DIALOG_TIMEOUT_MS });

  return (
    <>
      <Button variant="secondary" onClick={() => setAsking(true)}>
        Borrar oferta
      </Button>
      {asking && (
        <ConfirmDialog
          title={`¿Borrar «${role}» de ${company}?`}
          text="Se borran los datos y el texto de la oferta. No se puede deshacer."
          action="Borrar oferta"
          onConfirm={form.onSubmit}
          onCancel={() => setAsking(false)}
          pending={form.pending && 'Borrando oferta'}
          error={form.error?.message}
        />
      )}
    </>
  );
}
