'use client';

import { unstable_rethrow } from 'next/navigation';
import { useId, useRef, useState, useTransition, type FormEvent } from 'react';
import { failure, type ActionError, type ActionResult, type FormAction } from '@/api/result';
import { oversizedFile } from '@/files/upload';

export interface FieldProps {
  name: string;
  'aria-invalid'?: true;
  'aria-describedby'?: string;
}

export interface ActionForm {
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  pending: boolean;
  error: ActionError | undefined;
  field: (name: string) => FieldProps;
  fieldError: (name: string) => { id: string; children: string | undefined };
}

/** Envía por `onSubmit`: en React 19, `<form action>` vacía el formulario aunque la acción falle. */
export function useActionForm<T>(
  action: FormAction<T>,
  { onSuccess }: { onSuccess?: (data: T) => void } = {},
): ActionForm {
  const id = useId();
  const [error, setError] = useState<ActionError>();
  const [pending, startTransition] = useTransition();
  const sending = useRef(false);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current || pending) return;

    const form = new FormData(event.currentTarget);
    const tooLarge = oversizedFile(form);
    if (tooLarge) {
      setError(tooLarge);
      return;
    }

    sending.current = true;
    setError(undefined);
    startTransition(async () => {
      let result: ActionResult<T>;
      try {
        result = await action(form);
      } catch (thrown) {
        // `redirect()` y `notFound()` llegan como errores de Next: los maneja Next.
        unstable_rethrow(thrown);
        result = failure(thrown);
      } finally {
        sending.current = false;
      }
      // Lo que cambia después de un `await` va en su propia transición (guía de Next, «interactive apps»).
      startTransition(() => {
        if (result.ok) onSuccess?.(result.data);
        else setError(result.error);
      });
    });
  }

  const errorId = (name: string) => `${id}-${name}-error`;

  return {
    onSubmit,
    pending,
    error,
    field: (name) =>
      error?.fields[name] ? { name, 'aria-invalid': true, 'aria-describedby': errorId(name) } : { name },
    fieldError: (name) => ({ id: errorId(name), children: error?.fields[name] }),
  };
}
