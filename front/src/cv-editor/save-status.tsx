'use client';

import { useRouter } from 'next/navigation';
import { useSyncExternalStore } from 'react';
import { Icon } from '@/shell/icons';
import { Button } from '@/ui/button';
import { useEditor } from './editor-context';
import { saveProblem } from './save-problem';

export function SaveStatus() {
  const { save, session } = useEditor();
  const router = useRouter();
  const { status } = save;
  const problem = saveProblem(save);
  const { history } = session;
  const unfinished = useSyncExternalStore(history.subscribe, history.hasUnfinished, () => false);
  const done = unfinished ? 'Falta completar una fecha' : 'Guardado';

  return (
    // En una ventana angosta, un problema baja los botones en vez de quedar de a una palabra por renglón.
    <div
      className={`flex min-w-0 flex-wrap items-center justify-between gap-x-200 gap-y-75 ${problem ? 'flex-1 basis-[320px]' : 'flex-auto'}`}
    >
      <div
        className={`flex min-w-0 items-center gap-75 body-6 ${problem ? 'flex-1 basis-[240px] text-text-error' : 'text-text-secondary'}`}
      >
        {status !== 'saving' && (
          <Icon name={problem || unfinished ? 'warning' : 'check'} size={16} className="shrink-0" />
        )}
        <p role="status" className="min-w-0">
          {problem ? `Sin guardar. ${problem}` : status === 'saved' ? done : 'Guardando'}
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
            session.autosave.discard();
            history.clear();
            window.location.reload();
          }}
        >
          Recargar CV
        </Button>
      )}
      {status === 'deleted' && (
        <Button
          variant="secondary"
          onClick={() => {
            session.autosave.discard();
            router.push('/base-cvs');
            // Sin esto, la barra lateral sigue contando el CV borrado.
            router.refresh();
          }}
        >
          Ir a CVs base
        </Button>
      )}
    </div>
  );
}
