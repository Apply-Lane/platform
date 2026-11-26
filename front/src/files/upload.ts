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
 * El error del archivo con el que el formulario supera el tope, o
 * `undefined`. El tope vale para los archivos juntos, porque Next corta el
 * cuerpo entero de la acción: con varios archivos, el error va en el campo del
 * que lo hace pasar. `useActionForm` lo usa para no mandar un formulario que
 * Next rechazaría sin decir por qué.
 */
export function oversizedFile(form: FormData): ActionError | undefined {
  let total = 0;
  for (const [name, value] of form) {
    if (typeof value === 'string') continue;
    total += value.size;
    if (total > MAX_UPLOAD_BYTES) {
      const max = `${MAX_UPLOAD_BYTES / MB} MB`;
      return {
        message: describeError({ code: 'validation_failed' }).message,
        fields: {
          [name]:
            value.size > MAX_UPLOAD_BYTES
              ? `El archivo pesa más de ${max}. Elegí uno más liviano.`
              : `Los archivos juntos pesan más de ${max}. Elegí archivos más livianos.`,
        },
        code: 'payload_too_large',
      };
    }
  }
  return undefined;
}
