import type { CvContent, SavedCvContent } from '@/api/client';
import type { ActionResult } from '@/api/result';
import { send } from './send';

export type SaveContent = (
  id: string,
  input: { revision: number; content: CvContent },
) => Promise<ActionResult<SavedCvContent>>;

/** Más que el límite del servidor de Next con el back: solo vence si es él quien no responde. */
const TIMEOUT_MS = 15_000;

export const editorPath = (id: string) => `/base-cvs/${id}`;

export const saveContent: SaveContent = (id, input) => send('PUT', `${editorPath(id)}/content`, input, TIMEOUT_MS);
