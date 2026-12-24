'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ConfirmDialog } from '@/ui/confirm-dialog';
import type { Autosave } from './autosave';
import { useEditor } from './editor-context';

/** Lo que se espera a que termine un guardado antes de preguntar: casi siempre alcanza. */
const GRACE_MS = 500;

/** Al salir con cambios sin guardar, primero los guarda; si no puede, avisa antes de salir. */
export function LeaveGuard() {
  const { autosave } = useEditor().session;
  const router = useRouter();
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

  useEffect(() => {
    function onClick(event: MouseEvent) {
      const url = navigationUrl(event);
      if (!url || !autosave.unsaved()) return;
      event.preventDefault();
      event.stopPropagation();
      attempt(() => router.push(url));
    }

    // «Atrás» y «Adelante». Donde no se puede frenar, la sesión sigue guardando y avisa si no puede.
    const navigation = 'navigation' in window ? window.navigation : undefined;
    function onNavigate(event: NavigateEvent) {
      if (event.navigationType !== 'traverse' || !event.cancelable || !autosave.unsaved()) return;
      const { key } = event.destination;
      event.preventDefault();
      attempt(() => navigation?.traverseTo(key));
    }

    // En la captura, para llegar antes que el <Link> de cualquier parte de la app.
    window.addEventListener('click', onClick, { capture: true });
    navigation?.addEventListener('navigate', onNavigate);
    return () => {
      window.removeEventListener('click', onClick, { capture: true });
      navigation?.removeEventListener('navigate', onNavigate);
    };
  }, [autosave, attempt, router]);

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

/** A dónde va un clic, si es un link que cambia de pantalla en esta misma pestaña. */
function navigationUrl(event: MouseEvent): string | undefined {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return undefined;
  const anchor = event.target instanceof Element ? event.target.closest('a') : null;
  if (!anchor?.href || anchor.target || anchor.hasAttribute('download')) return undefined;
  const { origin, pathname, search, hash } = new URL(anchor.href);
  if (origin !== window.location.origin || pathname === window.location.pathname) return undefined;
  return `${pathname}${search}${hash}`;
}
