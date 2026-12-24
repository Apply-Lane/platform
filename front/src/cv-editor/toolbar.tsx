import { Icon } from '@/shell/icons';
import { Button } from '@/ui/button';
import { InlineError } from '@/ui/inline-error';
import { useEditor } from './editor-context';
import { useExport } from './export/use-export';
import { SaveStatus } from './save-status';

export function EditorToolbar() {
  const { ready } = useEditor();
  const { start, pending, error } = useExport();

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-75">
      <div className="flex flex-wrap items-center gap-x-200 gap-y-75">
        <SaveStatus />
        {/* Con `disabled` perdería el foco al tocarlo. */}
        <Button variant="secondary" disabled={!ready} aria-disabled={pending || undefined} onClick={start}>
          <Icon name="file" size={16} />
          {pending ? 'Exportando PDF' : 'Exportar PDF'}
        </Button>
      </div>
      <InlineError>{error}</InlineError>
    </div>
  );
}
