import type { CvExport } from '@/api/client';
import { downloadFile } from '@/files/download-file';
import type { Autosave } from '../autosave';
import { editorPath } from '../save-content';
import { send } from '../send';

export type ExportState =
  | { status: 'idle' | 'exporting' | 'exported' }
  /** No se exportó: hay cambios que no se pudieron guardar, o el CV cambió en otra pestaña. */
  | { status: 'unsaved' | 'changed_elsewhere' }
  | { status: 'failed'; message: string };

/** Vive en la sesión, como el guardado: salir del editor no corta la exportación, y al volver se ve cómo terminó. */
export interface Exporter {
  state: () => ExportState;
  subscribe: (listener: () => void) => () => void;
  /** Guarda lo que falte, exporta y baja el archivo. Si ya está exportando, no hace nada. */
  start: () => void;
}

/** Más que lo que el servidor de Next espera al back (`app/base-cvs/[id]/exports/route.ts`). */
const TIMEOUT_MS = 30_000;

export const IDLE: ExportState = { status: 'idle' };
const DELETED: ExportState = { status: 'failed', message: 'No se exportó: este CV se borró.' };

export function createExporter(id: string, autosave: Autosave): Exporter {
  let state = IDLE;
  const listeners = new Set<() => void>();

  function publish(next: ExportState) {
    state = next;
    listeners.forEach((listener) => listener());
  }

  return {
    state: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    start() {
      if (state.status === 'exporting') return;
      publish({ status: 'exporting' });
      void exportCv(id, autosave).then(publish);
    },
  };
}

/** Exporta lo que se ve: guarda lo que falte y pide esa revisión. Si no puede guardar, no exporta la anterior. */
async function exportCv(id: string, autosave: Autosave): Promise<ExportState> {
  while (true) {
    const status = await autosave.finish();
    if (status === 'conflict') return { status: 'changed_elsewhere' };
    if (status === 'deleted') return DELETED;
    if (status !== 'saved') return { status: 'unsaved' };

    const revision = autosave.revision();
    const result = await send<CvExport>('POST', `${editorPath(id)}/exports`, { revision }, TIMEOUT_MS);
    if (result.ok) {
      const error = await downloadFile(`/cv-exports/${result.data.id}/pdf`);
      return error ? { status: 'failed', message: error.message } : { status: 'exported' };
    }
    if (result.error.code === 'not_found') return DELETED;
    if (result.error.code !== 'conflict') return { status: 'failed', message: result.error.message };
    // Si se siguió editando, la revisión nueva es de acá: se exporta esa.
    const editedHere = autosave.pending() || autosave.revision() !== revision;
    if (!editedHere) return { status: 'changed_elsewhere' };
  }
}
