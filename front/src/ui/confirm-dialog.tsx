'use client';

import { useEffect, useId, useRef, type FormEvent } from 'react';
import { Button } from './button';
import { InlineError } from './inline-error';

/** Se abre al aparecer. Al cancelar, el navegador devuelve el foco a donde estaba. */
export function ConfirmDialog({
  title,
  text,
  action,
  cancel = 'Cancelar',
  onConfirm,
  onCancel,
  pending,
  error,
}: {
  title: string;
  text: string;
  action: string;
  cancel?: string;
  /** Es el envío de un formulario: acepta el `onSubmit` de `useActionForm`. */
  onConfirm: (event: FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
  /** Qué dice el botón mientras se hace. */
  pending?: string | false;
  error?: string;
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
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onConfirm(event);
        }}
        className="flex flex-col gap-300"
      >
        <div className="flex flex-col gap-75 wrap-break-word">
          <h2 id={`${id}-title`} className="heading-6">
            {title}
          </h2>
          <p id={`${id}-text`} className="body-6 text-text-secondary">
            {text}
          </p>
        </div>
        <InlineError>{error}</InlineError>
        <div className="flex flex-wrap justify-end gap-75">
          {/* Primero, para que el diálogo le dé el foco al abrirse. */}
          <Button variant="secondary" onClick={() => dialog.current?.close()}>
            {cancel}
          </Button>
          <Button type="submit" variant="danger" disabled={Boolean(pending)}>
            {pending || action}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
