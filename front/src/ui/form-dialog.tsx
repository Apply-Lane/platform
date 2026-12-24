'use client';

import { useEffect, useId, useRef, type FormEvent, type ReactNode } from 'react';
import type { DialogForm } from '@/forms/use-action-form';
import { Button } from './button';
import { InlineError } from './inline-error';

export interface FormDialogProps {
  title: string;
  text?: string;
  action: string;
  cancel?: string;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
  /** Si envía algo, el de `useDialogForm`. Con el pedido enviado el diálogo no se cierra: se haría igual. */
  form?: Pick<DialogForm, 'pending' | 'waiting' | 'expired' | 'error'>;
  /** Qué dice el botón mientras se hace. */
  pending?: string;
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
  form,
  pending,
  danger,
  children,
}: FormDialogProps) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  const locked = form?.pending && !form.waiting;
  useEffect(() => {
    if (!locked) return;
    // Chrome deja frenar `cancel` una sola vez: el segundo Escape seguido cierra igual, salvo que se frene la tecla.
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') event.preventDefault();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [locked]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={`${id}-title`}
      aria-describedby={text && `${id}-text`}
      onCancel={(event) => locked && event.preventDefault()}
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
        <InlineError>{form?.error?.message}</InlineError>
        <div className="flex flex-wrap justify-end gap-75">
          {/* Antes que la acción: sin campos, el diálogo le da el foco al abrirse. */}
          <Button variant="secondary" disabled={locked} onClick={() => dialog.current?.close()}>
            {cancel}
          </Button>
          {form?.expired ? (
            <Button onClick={() => window.location.reload()}>Recargar la página</Button>
          ) : (
            <Button type="submit" variant={danger ? 'danger' : 'primary'} aria-disabled={form?.pending}>
              {(form?.pending && pending) || action}
            </Button>
          )}
        </div>
      </form>
    </dialog>
  );
}
