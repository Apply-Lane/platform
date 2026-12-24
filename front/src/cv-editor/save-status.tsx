'use client';

import { Icon } from '@/shell/icons';
import { Button } from '@/ui/button';
import { useCvSessions } from './cv-sessions';
import { useEditor } from './editor-context';
import { saveProblem } from './save-problem';

export function SaveStatus() {
  const { save, session } = useEditor();
  const { discard, reload } = useCvSessions();
  const { status } = save;
  const problem = saveProblem(save);

  return (
    <div className="flex min-w-0 flex-1 items-center justify-between gap-200">
      <div className={`flex min-w-0 items-center gap-75 body-6 ${problem ? 'text-text-error' : 'text-text-secondary'}`}>
        {status !== 'saving' && <Icon name={problem ? 'warning' : 'check'} size={16} className="shrink-0" />}
        <p role="status" className="min-w-0">
          {problem ? `Sin guardar. ${problem}` : status === 'saved' ? 'Guardado' : 'Guardando'}
        </p>
      </div>
      {status === 'retrying' && (
        <Button variant="secondary" onClick={session.autosave.retry}>
          Reintentar
        </Button>
      )}
      {status === 'conflict' && (
        <Button
          variant="secondary"
          onClick={() => {
            discard(session);
            reload();
          }}
        >
          Recargar CV
        </Button>
      )}
      {status === 'outdated' && (
        <Button variant="secondary" onClick={reload}>
          Recargar página
        </Button>
      )}
    </div>
  );
}
