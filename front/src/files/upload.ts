// Rutas relativas, sin `@/`: `next.config.ts` importa este archivo y ahí no hay alias.
import { describeError } from '../api/problem';
import type { ActionError } from '../api/result';

const MB = 1024 * 1024;

/** Hipótesis: provisorio hasta S8 (#14). */
export const MAX_UPLOAD_BYTES = 5 * MB;

/** Vale para todas las acciones. El margen es para multipart y el resto del formulario. */
export const ACTION_BODY_LIMIT = MAX_UPLOAD_BYTES + 64 * 1024;

/** El tope vale para los archivos juntos: Next corta el cuerpo entero de la acción, sin decir por qué. */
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
