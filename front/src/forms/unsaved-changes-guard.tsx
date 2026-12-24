'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { ConfirmDialog } from '@/ui/confirm-dialog';
import { useLeaveInterceptor } from './use-leave-interceptor';

/** Pregunta antes de salir, cerrar o recargar si `unsaved`. Va afuera del `<form>`: el diálogo tiene el suyo. */
export function UnsavedChangesGuard({ unsaved, text }: { unsaved: () => boolean; text: string }) {
  const [asked, setAsked] = useState<{ leave: () => void }>();
  const leaving = useRef(false);
  const blocked = () => !leaving.current && unsaved();
  useLeaveInterceptor(blocked, (leave) => setAsked({ leave }));

  const onBeforeUnload = useEffectEvent((event: BeforeUnloadEvent) => {
    if (blocked()) event.preventDefault();
  });
  useEffect(() => {
    const handle = (event: BeforeUnloadEvent) => onBeforeUnload(event);
    window.addEventListener('beforeunload', handle);
    return () => window.removeEventListener('beforeunload', handle);
  }, []);

  if (!asked) return null;
  return (
    <ConfirmDialog
      title="Hay cambios sin guardar"
      text={text}
      action="Salir sin guardar"
      cancel="Seguir editando"
      onConfirm={() => {
        leaving.current = true;
        setAsked(undefined);
        asked.leave();
      }}
      onCancel={() => setAsked(undefined)}
    />
  );
}
