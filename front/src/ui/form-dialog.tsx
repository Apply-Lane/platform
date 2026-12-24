'use client';

import { useEffect, useId, useRef, type FormEvent, type ReactNode } from 'react';
import { Button } from './button';
import { InlineError } from './inline-error';

export interface FormDialogProps {
  title: string;
  text?: string;
  action: string;
  cancel?: string;
  /** Acepta el `onSubmit` de `useActionForm`. */
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
  /** Qué dice el botón mientras se hace. */
  pending?: string | false;
  error?: string;
  danger?: boolean;
  children?: ReactNode;
}

/** Un formulario en un diálogo. Se abre al aparecer. Al cancelar, el navegador devuelve el foco a donde estaba. */
export function FormDialog({
  title,
  text,
  action,
  cancel = 'Cancelar',
  onSubmit,
  onCancel,
  pending,
  error,
  danger,
  children,
}: FormDialogProps) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={`${id}-title`}
      aria-describedby={text && `${id}-text`}
      onClose={onCancel}
      className="m-auto w-[calc(100%-2*var(--space-200))] max-w-[560px] rounded-r24 p-300 text-text-primary glass backdrop:bg-surface-base/60"
    >
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit(event);
        }}
        className="flex flex-col gap-300"
      >
        <div className="flex flex-col gap-75 wrap-break-word">
          <h2 id={`${id}-title`} className="heading-6">
            {title}
          </h2>
          {text && (
            <p id={`${id}-text`} className="body-6 text-text-secondary">
              {text}
            </p>
          )}
        </div>
        {children}
        <InlineError>{error}</InlineError>
        <div className="flex flex-wrap justify-end gap-75">
          {/* Antes que la acción: sin campos, el diálogo le da el foco al abrirse. */}
          <Button variant="secondary" onClick={() => dialog.current?.close()}>
            {cancel}
          </Button>
          <Button type="submit" variant={danger ? 'danger' : 'primary'} disabled={Boolean(pending)}>
            {pending || action}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
