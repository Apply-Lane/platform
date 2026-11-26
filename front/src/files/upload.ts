// Rutas relativas, sin `@/`: `next.config.ts` importa este archivo y ahí no hay alias.
import { describeError } from '../api/problem';
import type { ActionError } from '../api/result';

const MB = 1024 * 1024;

/**
 * Tope de un archivo subido.
 *
 * **Hipótesis:** 5 MB es provisorio. Lo fija S8 (#14) junto con los demás
 * límites de la importación (T24, #40), y cuando responda se cambia solo acá.
 * El back aplica después sus propios límites: el archivo no es confiable.
 */
export const MAX_UPLOAD_BYTES = 5 * MB;

/**
 * Tope del cuerpo de una acción (`serverActions.bodySizeLimit` en
 * `next.config.ts`): el archivo más el resto del formulario y lo que agrega
 * multipart, para el que Next sugiere 10 a 20 KB de margen. Vale para todas
 * las acciones; sin configurarlo, Next corta en 1 MB.
 */
export const ACTION_BODY_LIMIT = MAX_UPLOAD_BYTES + 64 * 1024;

/**
 * El error del primer archivo del formulario que supera el tope, o
 * `undefined`. `useActionForm` lo usa para no mandar un archivo que Next
 * rechazaría sin decir por qué.
 */
export function oversizedFile(form: FormData): ActionError | undefined {
  for (const [name, value] of form) {
    if (typeof value !== 'string' && value.size > MAX_UPLOAD_BYTES) {
      return {
        message: describeError({ code: 'validation_failed' }).message,
        fields: { [name]: `El archivo pesa más de ${MAX_UPLOAD_BYTES / MB} MB. Elegí uno más liviano.` },
        code: 'payload_too_large',
      };
    }
  }
  return undefined;
}
