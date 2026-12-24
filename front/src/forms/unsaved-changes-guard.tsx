'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { ConfirmDialog } from '@/ui/confirm-dialog';
import { useLeaveInterceptor, type Leave } from './use-leave-interceptor';

/** Lo que se espera a que termine un guardado antes de preguntar: casi siempre alcanza. */
export const GRACE_MS = 500;

/**
 * Pregunta antes de salir, cerrar o recargar si `unsaved`. Si se está guardando, primero espera: guardado, sale solo.
 * Va afuera del `<form>`: el diálogo tiene el suyo.
 */
export function UnsavedChangesGuard({
  unsaved,
  saving,
  text,
}: {
  unsaved: () => boolean;
  saving: boolean;
  text: string;
}) {
  const [asking, setAsking] = useState(false);
  const leaving = useRef<Leave>(undefined);
  const confirmed = useRef(false);
  const blocked = () => !confirmed.current && unsaved();

  function leaveNow(options?: Parameters<Leave>[0]) {
    const leave = leaving.current;
    leaving.current = undefined;
    setAsking(false);
    leave?.(options);
  }

  useLeaveInterceptor(blocked, (leave) => {
    leaving.current = leave;
    if (!saving) return setAsking(true);
    setTimeout(() => {
      if (leaving.current === leave) setAsking(true);
    }, GRACE_MS);
  });

  const onSaved = useEffectEvent(() => {
    if (!leaving.current) return;
    if (unsaved()) setAsking(true);
    else leaveNow();
  });
  useEffect(() => {
    if (!saving) queueMicrotask(() => onSaved());
  }, [saving]);

  const onBeforeUnload = useEffectEvent((event: BeforeUnloadEvent) => {
    if (blocked()) event.preventDefault();
  });
  useEffect(() => {
    const handle = (event: BeforeUnloadEvent) => onBeforeUnload(event);
    window.addEventListener('beforeunload', handle);
    return () => window.removeEventListener('beforeunload', handle);
  }, []);

  if (!asking) return null;
  return (
    <ConfirmDialog
      title="Hay cambios sin guardar"
      text={text}
      action="Salir sin guardar"
      cancel="Seguir editando"
      onConfirm={() => {
        confirmed.current = true;
        leaveNow({ reload: saving });
      }}
      onCancel={() => {
        leaving.current = undefined;
        setAsking(false);
      }}
    />
  );
}
