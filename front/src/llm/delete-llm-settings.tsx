'use client';

import { useState } from 'react';
import type { FormAction } from '@/api/result';
import { DIALOG_TIMEOUT_MS, useActionForm } from '@/forms/use-action-form';
import { Button } from '@/ui/button';
import { ConfirmDialog } from '@/ui/confirm-dialog';

export function DeleteLlmSettings({ action, onDeleted }: { action: FormAction<unknown>; onDeleted: () => void }) {
  const [asking, setAsking] = useState(false);
  const form = useActionForm(action, { onSuccess: onDeleted, timeoutMs: DIALOG_TIMEOUT_MS });

  return (
    <>
      <Button variant="secondary" onClick={() => setAsking(true)}>
        Borrar configuración
      </Button>
      {asking && (
        <ConfirmDialog
          title="¿Borrar la configuración del LLM?"
          text="Se borra la API key de esta máquina. Para volver a usar un LLM vas a tener que cargarla de nuevo."
          action="Borrar configuración"
          onConfirm={form.onSubmit}
          onCancel={() => setAsking(false)}
          pending={form.pending && 'Borrando configuración'}
          error={form.error?.message}
        />
      )}
    </>
  );
}
