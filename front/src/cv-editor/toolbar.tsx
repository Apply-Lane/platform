import { useSyncExternalStore } from 'react';
import { Icon } from '@/shell/icons';
import { Button } from '@/ui/button';
import { InlineError } from '@/ui/inline-error';
import { useEditor } from './editor-context';
import { UndoButtons } from './history/undo-buttons';
import { exportProblem } from './export/export-problem';
import { IDLE } from './export/exporter';
import { SaveStatus } from './save-status';

export function EditorToolbar() {
  const { ready, save, session } = useEditor();
  const { state, subscribe, start } = session.exporter;
  const exported = useSyncExternalStore(subscribe, state, () => IDLE);
  const exporting = exported.status === 'exporting';

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-75">
      <div className="flex flex-wrap items-center gap-x-200 gap-y-75">
        <SaveStatus />
        {/* Si no entran, bajan juntos. */}
        <div className="ml-auto flex items-center gap-x-200">
          <UndoButtons />
          {/* Con `disabled` perdería el foco al tocarlo. */}
          <Button variant="secondary" disabled={!ready} aria-disabled={exporting || undefined} onClick={start}>
            <Icon name="file" size={16} />
            {exporting ? 'Exportando PDF' : 'Exportar PDF'}
          </Button>
        </div>
        {/* Un lector de pantalla no lee solo el cambio de texto del botón. */}
        <p role="status" className="sr-only">
          {exporting ? 'Exportando PDF' : exported.status === 'exported' && 'PDF exportado'}
        </p>
      </div>
      <InlineError>{exportProblem(exported, save)}</InlineError>
    </div>
  );
}
