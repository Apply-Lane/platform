import type { SaveState } from '../autosave';
import type { ExportState } from './exporter';

/** Por qué no se exportó, y qué hacer. Depende también del guardado, que puede cambiar después. */
export function exportProblem(exported: ExportState, save: SaveState): string | undefined {
  if (exported.status === 'failed') return exported.message;
  if (exported.status !== 'unsaved' && exported.status !== 'changed_elsewhere') return undefined;

  // Qué pasó y qué se pierde ya lo dice el estado del guardado, al lado de «Recargar CV».
  if (save.status === 'conflict') return 'No se exportó. Después de recargar el CV, volvé a exportar.';
  if (save.status === 'deleted') return undefined;
  if (exported.status === 'changed_elsewhere') {
    return 'No se exportó: este CV cambió en otra pestaña. Recargá la página y volvé a exportar.';
  }
  if (save.status === 'saved') return undefined;
  return 'No se exportó: hay cambios sin guardar. Cuando se guarden, volvé a exportar.';
}
