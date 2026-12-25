'use client';

import { unstable_rethrow } from 'next/navigation';
import { useEffect, useId, useRef, useState, useTransition, type FormEvent } from 'react';
import { failure, type ActionError, type ActionResult, type FormAction } from '@/api/result';
import { oversizedFile } from '@/files/upload';

export interface FieldProps {
  name: string;
  'aria-invalid'?: true;
  'aria-describedby'?: string;
}

export interface ActionForm {
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  /** Va en el `busy` del botón que envía: con `disabled` perdería el foco. Un segundo envío se ignora. */
  pending: boolean;
  error: ActionError | undefined;
  field: (name: string) => FieldProps;
  fieldError: (name: string) => { id: string; children: string | undefined };
}

export interface DialogForm extends ActionForm {
  /** Está `pending`, pero todavía no se envió nada: espera a `before`. */
  waiting: boolean;
  /** Nadie contestó a tiempo, y no se sabe si se hizo. No se puede enviar otra vez: Next lo haría después del primero. */
  expired: boolean;
}

export interface ActionFormOptions<T> {
  onSuccess?: (data: T) => void;
  /** Para lo que cambia fuera del formulario: el error ya queda en `error`. */
  onFailure?: (error: ActionError) => void;
  /** Qué decir si se pierde la respuesta. Para lo que crea algo: puede haberse creado, y repetirlo lo duplica. */
  unanswered?: string;
  /**
   * Lo que hay que esperar antes de enviar, si hay algo. Si devuelve un error, no se envía. Si mientras tanto se cierra
   * el diálogo o se cambia de pantalla, tampoco.
   */
  before?: (form: FormData) => Promise<ActionError | undefined> | undefined;
}

const DIALOG_TIMEOUT_MS = 30_000;

const TIMED_OUT: ActionError = {
  code: null,
  message:
    'Apply Lane tardó demasiado en responder. Puede que el cambio se haya hecho igual: recargá la página antes de volver a intentar.',
  fields: {},
};

/** Envía por `onSubmit`: en React 19, `<form action>` vacía el formulario aunque la acción falle. */
export function useActionForm<T>(action: FormAction<T>, options: ActionFormOptions<T> = {}): ActionForm {
  return useSubmission(action, options);
}

/**
 * El de un diálogo, que con el pedido enviado no se puede cerrar: si en 30 segundos no terminó, devuelve el control.
 * Puede llamar dos veces a `onSuccess` con el mismo resultado.
 */
export function useDialogForm<T>(action: FormAction<T>, options: ActionFormOptions<T> = {}): DialogForm {
  return useSubmission(action, options, DIALOG_TIMEOUT_MS);
}

function useSubmission<T>(
  action: FormAction<T>,
  { onSuccess, onFailure, unanswered, before }: ActionFormOptions<T>,
  timeoutMs?: number,
): DialogForm {
  const id = useId();
  const [error, setError] = useState<ActionError>();
  const [sent, startTransition] = useTransition();
  const [waiting, setWaiting] = useState(false);
  const [released, setReleased] = useState(false);
  const pending = waiting || (sent && !released);
  const expired = error === TIMED_OUT;
  const sending = useRef(false);
  const mounted = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const origin = useRef<{ form: HTMLFormElement; focused: Element | null }>(undefined);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  // Cuando termina la transición y no cuando contesta la acción: entre las dos llega la pantalla nueva, o no llega.
  useEffect(() => {
    if (!sent) clearTimeout(timer.current);
  }, [sent]);

  useEffect(() => {
    if (!error || !origin.current) return;
    const { form, focused } = origin.current;
    const { activeElement } = document;
    // Quien siguió en otro campo mientras se enviaba se queda ahí.
    if (activeElement !== focused && activeElement !== document.body) return;
    const invalid = form.querySelector<HTMLElement>('[aria-invalid="true"]');
    // Sin un campo para marcar vuelve al botón: si estuvo deshabilitado, lo perdió.
    if (invalid) invalid.focus();
    else if (focused instanceof HTMLElement) focused.focus();
  }, [error]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current || pending || expired) return;

    const element = event.currentTarget;
    origin.current = { form: element, focused: document.activeElement };
    const form = new FormData(element);
    const tooLarge = oversizedFile(form);
    if (tooLarge) {
      setError(tooLarge);
      return;
    }

    sending.current = true;
    setError(undefined);
    setReleased(false);
    const wait = before?.(form);
    if (!wait) return send(form, element);

    // Afuera de la transición: una que espera retiene a las demás, también a las que navegan.
    setWaiting(true);
    void wait.then((problem) => {
      setWaiting(false);
      if (!problem && isOpen(element)) return send(form, element);
      sending.current = false;
      setError(problem);
    });
  }

  function send(form: FormData, element: HTMLFormElement) {
    let answer: ActionResult<T> | 'redirected' | undefined;

    // Con cambios de estado comunes: los de la transición no se ven mientras el router siga esperando.
    function release() {
      if (!mounted.current) return;
      setReleased(true);
      if (!answer) return setError(TIMED_OUT);
      if (answer !== 'redirected') {
        if (!answer.ok) {
          setError(answer.error);
          return onFailure?.(answer.error);
        }
        onSuccess?.(answer.data);
      }
      element.closest('dialog')?.close();
    }

    const timeout = new Promise<undefined>((resolve) => {
      if (timeoutMs === undefined) return;
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        release();
        resolve(undefined);
      }, timeoutMs);
    });

    startTransition(async () => {
      let result: ActionResult<T> | undefined;
      try {
        result = await Promise.race([action(form), timeout]);
      } catch (thrown) {
        answer = 'redirected';
        // `redirect()` y `notFound()` llegan como errores de Next: los maneja Next.
        unstable_rethrow(thrown);
        result = failure(thrown);
      } finally {
        sending.current = false;
      }
      if (!result) return;
      if (unanswered && !result.ok && !result.error.code) {
        result = { ok: false, error: { ...result.error, message: unanswered } };
      }
      const outcome = (answer = result);
      // Lo que cambia después de un `await` va en su propia transición (guía de Next, «interactive apps»).
      startTransition(() => {
        if (outcome.ok) return onSuccess?.(outcome.data);
        setError(outcome.error);
        onFailure?.(outcome.error);
      });
    });
  }

  const errorId = (name: string) => `${id}-${name}-error`;

  return {
    onSubmit,
    pending,
    waiting,
    expired,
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
