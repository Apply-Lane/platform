import type { SaveState } from '../autosave';
import type { ExportState } from './exporter';

const CHANGED_ELSEWHERE = 'No se exportó: este CV cambió en otra pestaña.';

/** Por qué no se exportó, y qué hacer. Depende también del guardado, que puede cambiar después. */
export function exportProblem(exported: ExportState, save: SaveState): string | undefined {
  if (exported.status === 'failed') return exported.message;
  if (exported.status !== 'unsaved' && exported.status !== 'changed_elsewhere') return undefined;

  // Recargar la página retoma lo que no se guardó, y con eso el conflicto: solo lo descarta «Recargar CV».
  if (save.status === 'conflict') {
    return `${CHANGED_ELSEWHERE} Copiá lo que quieras conservar, porque se pierde lo que no se guardó, tocá «Recargar CV» y volvé a exportar.`;
  }
  if (exported.status === 'changed_elsewhere') return `${CHANGED_ELSEWHERE} Recargá la página y volvé a exportar.`;
  if (save.status === 'saved') return undefined;
  return 'No se exportó: hay cambios sin guardar. Cuando se guarden, volvé a exportar.';
}
