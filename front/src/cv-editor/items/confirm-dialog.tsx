'use client';

import { useEffect, useId, useRef } from 'react';
import { Button } from '@/ui/button';

/** Se abre al aparecer. Al cancelar, el navegador devuelve el foco a donde estaba. */
export function ConfirmDialog({
  title,
  text,
  action,
  onConfirm,
  onCancel,
}: {
  title: string;
  text: string;
  action: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-text`}
      onClose={onCancel}
      className="m-auto w-[calc(100%-2*var(--space-200))] max-w-[560px] rounded-r24 p-300 text-text-primary glass backdrop:bg-surface-base/60"
    >
      <div className="flex flex-col gap-300">
        <div className="flex flex-col gap-75 wrap-break-word">
          <h2 id={`${id}-title`} className="heading-6">
            {title}
          </h2>
          <p id={`${id}-text`} className="body-6 text-text-secondary">
            {text}
          </p>
        </div>
        <div className="flex flex-wrap justify-end gap-75">
          {/* Primero, para que el diálogo le dé el foco al abrirse. */}
          <Button variant="secondary" onClick={() => dialog.current?.close()}>
            Cancelar
          </Button>
          <Button variant="danger" onClick={onConfirm}>
            {action}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
