import type { CvExport } from '@/api/client';
import { editorPath } from '../save-content';
import { send } from '../send';
import type { EditorSession } from '../sessions';

export type ExportOutcome =
  | { type: 'exported'; url: string }
  /** `unsaved`: no se exportó porque hay cambios que no se pudieron guardar. */
  | { type: 'failed'; message: string; unsaved?: boolean };

/** Más que lo que el servidor de Next espera al back (`app/base-cvs/[id]/exports/route.ts`). */
const TIMEOUT_MS = 30_000;

const CHANGED_ELSEWHERE = 'No se exportó: este CV cambió en otra pestaña. Recargá la página y volvé a exportar.';
const UNSAVED = 'No se exportó: hay cambios sin guardar. Cuando se guarden, volvé a exportar.';

/** Exporta lo que se ve: guarda lo que falte y pide esa revisión. Si no puede guardar, no exporta la anterior. */
export async function exportCv({ id, autosave }: EditorSession): Promise<ExportOutcome> {
  while (true) {
    const status = await autosave.finish();
    if (status === 'conflict') return { type: 'failed', message: CHANGED_ELSEWHERE };
    if (status !== 'saved') return { type: 'failed', message: UNSAVED, unsaved: true };

    const revision = autosave.revision();
    const result = await send<CvExport>('POST', `${editorPath(id)}/exports`, { revision }, TIMEOUT_MS);
    if (result.ok) return { type: 'exported', url: `/cv-exports/${result.data.id}/pdf` };
    if (result.error.code !== 'conflict') return { type: 'failed', message: result.error.message };
    // Si se siguió editando, la revisión nueva es de acá: se exporta esa.
    const editedHere = autosave.pending() || autosave.revision() !== revision;
    if (!editedHere) return { type: 'failed', message: CHANGED_ELSEWHERE };
  }
}
