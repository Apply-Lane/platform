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
  const { content, ready, save, session } = useEditor();
  const { state, subscribe, start } = session.exporter;
  const exported = useSyncExternalStore(subscribe, state, () => IDLE);
  const exporting = exported.status === 'exporting';
  const deleted = save.status === 'deleted';
  // Con otro cambio encima, el PDF ya no es lo que se ve.
  const upToDate = exported.status === 'exported' && exported.content === content;

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-75">
      <div className="flex flex-wrap items-center gap-x-200 gap-y-75">
        <SaveStatus />
        {/* «Exportando» ya lo muestra el botón, pero un lector de pantalla no lee solo ese cambio. */}
        <p role="status" className={upToDate ? 'flex items-center gap-75 body-6 text-text-secondary' : 'sr-only'}>
          {exporting && 'Exportando PDF'}
          {upToDate && (
            <>
              <Icon name="check" size={16} className="shrink-0" />
              {exported.unfinished ? 'PDF exportado sin la fecha que falta completar' : 'PDF exportado'}
            </>
          )}
        </p>
        {/* Si no entran, bajan juntos. */}
        <div className="ml-auto flex items-center gap-x-200">
          <UndoButtons />
          {/* Con `disabled` perdería el foco al tocarlo. */}
          <Button
            variant="secondary"
            disabled={!ready}
            busy={exporting}
            aria-disabled={deleted}
            onClick={deleted ? undefined : start}
          >
            <Icon name="file" size={16} />
            {exporting ? 'Exportando PDF' : 'Exportar PDF'}
          </Button>
        </div>
      </div>
      <InlineError>{exportProblem(exported, save)}</InlineError>
    </div>
  );
}
