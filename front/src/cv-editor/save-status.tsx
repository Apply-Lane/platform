'use client';

import { Icon } from '@/shell/icons';
import { Button } from '@/ui/button';
import { useEditor } from './editor-context';

export function SaveStatus() {
  const { save, autosave } = useEditor();
  const { status, message } = save;
  const failed = status !== 'saved' && status !== 'saving';

  function reload() {
    autosave.discard();
    window.location.reload();
  }

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-200 gap-y-75">
      <div className={`flex min-w-0 items-center gap-75 body-6 ${failed ? 'text-text-error' : 'text-text-secondary'}`}>
        {status !== 'saving' && <Icon name={failed ? 'warning' : 'check'} size={16} className="shrink-0" />}
        <p role="status" className="min-w-0">
          {status === 'saved' && 'Guardado'}
          {status === 'saving' && 'Guardando'}
          {status === 'retrying' && `Sin guardar. ${message} Lo que escribiste sigue acá y se reintenta solo.`}
          {status === 'rejected' && `Sin guardar. ${message}`}
          {status === 'conflict' &&
            'Este CV cambió en otra pestaña y acá ya no se guarda. Copiá lo que quieras conservar y recargalo.'}
        </p>
      </div>
      {status === 'retrying' && (
        <Button variant="secondary" onClick={autosave.retry}>
          Reintentar
        </Button>
      )}
      {status === 'conflict' && (
        <Button variant="secondary" onClick={reload}>
          Recargar CV
        </Button>
      )}
    </div>
  );
}
