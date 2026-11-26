'use client';

import { unstable_rethrow } from 'next/navigation';
import { useId, useRef, useState, useTransition, type FormEvent } from 'react';
import { failure, type ActionError, type ActionResult, type FormAction } from '@/api/result';
import { oversizedFile } from '@/files/upload';

/** Lo que va en el control de un campo: su `name` y, si tiene error, la marca y el enlace al texto. */
export interface FieldProps {
  name: string;
  'aria-invalid'?: true;
  'aria-describedby'?: string;
}

export interface ActionForm {
  /** Va en el `<form>`: manda el formulario a la acción, de a un envío por vez. */
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  /** Hay un envío en curso: el botón de enviar va con `disabled={pending}`. */
  pending: boolean;
  /** El error del último envío: `message` va en un `<InlineError>` junto al botón. */
  error: ActionError | undefined;
  /** Para el control del campo `name` (`<input {...form.field('name')} />`). */
  field: (name: string) => FieldProps;
  /** Para el error del campo `name` (`<InlineError {...form.fieldError('name')} />`). */
  fieldError: (name: string) => { id: string; children: string | undefined };
}

/**
 * Formulario que cambia datos con una acción (`src/<área>/actions.ts`).
 *
 * - Mientras se envía, `pending` es `true` y un segundo envío (doble clic,
 *   Enter) no sale.
 * - Lo tipeado no se pierde nunca: el envío va por `onSubmit` y no por
 *   `<form action>`, que en React 19 vacía el formulario al terminar, aunque
 *   la acción haya fallado.
 * - Si sale bien, llama a `onSuccess` con los datos. Los datos de la pantalla
 *   los refresca la acción, con `refresh()`, en la misma respuesta.
 * - Si sale mal, `error` tiene el texto general y uno por campo, con los
 *   nombres de campo de la API: los `name` de los controles son esos nombres.
 * - Un archivo que supera `MAX_UPLOAD_BYTES` no se manda: su campo lo dice.
 * - Un `redirect()` de la acción sigue su curso: no se muestra como error.
 */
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
