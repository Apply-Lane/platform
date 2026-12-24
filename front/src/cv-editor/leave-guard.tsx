'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useLeaveInterceptor } from '@/forms/use-leave-interceptor';
import { ConfirmDialog } from '@/ui/confirm-dialog';
import type { Autosave } from './autosave';
import { useEditor } from './editor-context';

/** Lo que se espera a que termine un guardado antes de preguntar: casi siempre alcanza. */
const GRACE_MS = 500;

/** Al salir con cambios sin guardar, primero los guarda; si no puede, avisa antes de salir. */
export function LeaveGuard() {
  const { autosave } = useEditor().session;
  const [asking, setAsking] = useState(false);
  const leaving = useRef<() => void>(undefined);

  const attempt = useCallback(
    (leave: () => void) => {
      leaving.current = leave;
      autosave.flush();
      const ask = () => {
        if (leaving.current === leave) setAsking(true);
      };
      if (hasFailed(autosave)) ask();
      else setTimeout(ask, GRACE_MS);
    },
    [autosave],
  );

  const leaveNow = useCallback(() => {
    const leave = leaving.current;
    leaving.current = undefined;
    setAsking(false);
    leave?.();
  }, []);

  useEffect(
    () =>
      autosave.subscribe(() => {
        // Tanto si se guardó como si se descartó.
        if (leaving.current && !autosave.unsaved()) leaveNow();
      }),
    [autosave, leaveNow],
  );

  // Donde no se puede frenar, la sesión sigue guardando y avisa si no puede.
  useLeaveInterceptor(() => autosave.unsaved(), attempt);

  if (!asking) return null;
  return (
    <ConfirmDialog
      title="Hay cambios sin guardar"
      text="Si salís ahora, se pierde lo último que escribiste en este CV."
      action="Salir sin guardar"
      cancel="Seguir editando"
      onConfirm={autosave.discard}
      onCancel={() => {
        leaving.current = undefined;
        setAsking(false);
      }}
    />
  );
}

function hasFailed(autosave: Autosave) {
  const { status } = autosave.state();
  return status !== 'saved' && status !== 'saving';
}
