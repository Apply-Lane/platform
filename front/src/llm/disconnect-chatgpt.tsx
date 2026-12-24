'use client';

import { useState } from 'react';
import type { ChatGptDisconnected } from '@/api/client';
import type { FormAction } from '@/api/result';
import { useDialogForm } from '@/forms/use-action-form';
import { Button } from '@/ui/button';
import { ConfirmDialog } from '@/ui/confirm-dialog';

export function DisconnectChatGpt({
  action,
  onDisconnected,
}: {
  action: FormAction<ChatGptDisconnected>;
  onDisconnected: (result: ChatGptDisconnected) => void;
}) {
  const [asking, setAsking] = useState(false);
  const form = useDialogForm(action, { onSuccess: onDisconnected });

  return (
    <>
      <Button variant="secondary" onClick={() => setAsking(true)}>
        Desconectar ChatGPT
      </Button>
      {asking && (
        <ConfirmDialog
          title="¿Desconectar ChatGPT?"
          text="Apply Lane deja de usar tu plan y borra el permiso de esta máquina. Tu cuenta de ChatGPT no cambia, y podés volver a conectarla."
          action="Desconectar ChatGPT"
          onConfirm={form.onSubmit}
          onCancel={() => setAsking(false)}
          form={form}
          pending="Desconectando ChatGPT"
        />
      )}
    </>
  );
}
