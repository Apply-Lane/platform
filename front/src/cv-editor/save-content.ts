import type { CvContent, SavedCvContent } from '@/api/client';
import { failure, type ActionResult } from '@/api/result';

export type SaveContent = (
  id: string,
  input: { revision: number; content: CvContent },
) => Promise<ActionResult<SavedCvContent>>;

/** Más que el límite del servidor de Next con el back: solo vence si es él quien no responde. */
const TIMEOUT_MS = 15_000;

export const editorPath = (id: string) => `/base-cvs/${id}`;

/** Nunca tira. Sin respuesta, no se sabe si el guardado entró. */
export const saveContent: SaveContent = async (id, input) => {
  try {
    const response = await fetch(`${editorPath(id)}/content`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return (await response.json()) as ActionResult<SavedCvContent>;
  } catch (error) {
    return failure(new TypeError('El guardado no tuvo respuesta', { cause: error }));
  }
};
