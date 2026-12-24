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
  /** Todavía no se envió nada: está esperando a `before`. */
  waiting: boolean;
  error: ActionError | undefined;
  field: (name: string) => FieldProps;
  fieldError: (name: string) => { id: string; children: string | undefined };
}

export interface ActionFormOptions<T> {
  onSuccess?: (data: T) => void;
  /**
   * Lo que hay que esperar antes de enviar, si hay algo. Si devuelve un error, no se envía. Si mientras tanto el
   * formulario se va o se cierra su diálogo, tampoco.
   */
  before?: (form: FormData) => Promise<ActionError | undefined> | undefined;
  /** Cuánto se espera la respuesta. Después se devuelve el control con un error, y lo que llegue tarde no cuenta. */
  timeoutMs?: number;
}

/** El de los diálogos, que no se pueden cerrar mientras esperan la respuesta. */
export const DIALOG_TIMEOUT_MS = 30_000;

const TIMED_OUT: ActionError = {
  code: null,
  message:
    'Apply Lane tardó demasiado en responder. Puede que el cambio se haya hecho igual: recargá la página antes de volver a intentar.',
  fields: {},
};

/** Envía por `onSubmit`: en React 19, `<form action>` vacía el formulario aunque la acción falle. */
export function useActionForm<T>(
  action: FormAction<T>,
  { onSuccess, before, timeoutMs }: ActionFormOptions<T> = {},
): ActionForm {
  const id = useId();
  const [error, setError] = useState<ActionError>();
  const [sent, startTransition] = useTransition();
  const [waiting, setWaiting] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const pending = waiting || (sent && !timedOut);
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
    setTimedOut(false);
    const wait = before?.(form);
    if (!wait) return send(form);

    // Afuera de la transición: una que espera retiene a las demás, también a las que navegan.
    const element = event.currentTarget;
    setWaiting(true);
    void wait.then((problem) => {
      setWaiting(false);
      if (!problem && isOpen(element)) return send(form);
      sending.current = false;
      setError(problem);
    });
  }

  function send(form: FormData) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<undefined>((resolve) => {
      if (timeoutMs === undefined) return;
      timer = setTimeout(() => {
        // Acá y no en la transición: esa no termina mientras el router siga esperando a la acción.
        setTimedOut(true);
        setError(TIMED_OUT);
        resolve(undefined);
      }, timeoutMs);
    });

    startTransition(async () => {
      let result: ActionResult<T> | undefined;
      try {
        result = await Promise.race([action(form), timeout]);
      } catch (thrown) {
        // `redirect()` y `notFound()` llegan como errores de Next: los maneja Next.
        unstable_rethrow(thrown);
        result = failure(thrown);
      } finally {
        clearTimeout(timer);
        sending.current = false;
      }
      if (!result) return;
      const outcome = result;
      // Lo que cambia después de un `await` va en su propia transición (guía de Next, «interactive apps»).
      startTransition(() => {
        if (outcome.ok) onSuccess?.(outcome.data);
        else setError(outcome.error);
      });
    });
  }

  const errorId = (name: string) => `${id}-${name}-error`;

  return {
    onSubmit,
    pending,
    waiting,
    error,
    field: (name) =>
      error?.fields[name] ? { name, 'aria-invalid': true, 'aria-describedby': errorId(name) } : { name },
    fieldError: (name) => ({ id: errorId(name), children: error?.fields[name] }),
  };
}

/** El evento `close` de un diálogo llega un instante después de cerrarse: se mira el diálogo, no el estado de React. */
function isOpen(form: HTMLFormElement) {
  return form.isConnected && form.closest('dialog')?.open !== false;
}
