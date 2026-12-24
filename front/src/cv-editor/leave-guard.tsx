'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ConfirmDialog } from '@/ui/confirm-dialog';
import type { Autosave } from './autosave';
import { useEditor } from './editor-context';

/** Lo que se espera a que termine un guardado antes de preguntar: casi siempre alcanza. */
const GRACE_MS = 500;

/**
 * Al salir con cambios sin guardar, primero los guarda; si no puede, avisa antes de salir. Una fecha a medio escribir
 * no se puede guardar: avisa siempre.
 */
export function LeaveGuard() {
  const { autosave, history } = useEditor().session;
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const leaving = useRef<() => void>(undefined);

  const wouldLose = useCallback(() => autosave.unsaved() || history.hasUnfinished(), [autosave, history]);

  const attempt = useCallback(
    (leave: () => void) => {
      leaving.current = leave;
      autosave.flush();
      const ask = () => {
        if (leaving.current === leave) setAsking(true);
      };
      if (hasFailed(autosave) || !autosave.unsaved()) ask();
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
        if (leaving.current && !wouldLose()) leaveNow();
      }),
    [autosave, wouldLose, leaveNow],
  );

  useEffect(() => {
    function onClick(event: MouseEvent) {
      const url = navigationUrl(event);
      if (!url || !wouldLose()) return;
      event.preventDefault();
      event.stopPropagation();
      attempt(() => router.push(url));
    }

    // «Atrás» y «Adelante». Donde no se puede frenar, la sesión sigue guardando y avisa si no puede.
    const navigation = 'navigation' in window ? window.navigation : undefined;
    function onNavigate(event: NavigateEvent) {
      if (event.navigationType !== 'traverse' || !event.cancelable || !wouldLose()) return;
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
  }, [wouldLose, attempt, router]);

  // La barra lateral sigue contando un CV que se borró. Con el editor abierto no se puede: la página pasaría a ser «no
  // encontrada» y se perdería lo escrito.
  useEffect(
    () => () => {
      if (autosave.state().status === 'deleted') router.refresh();
    },
    [autosave, router],
  );

  if (!asking) return null;
  const onlyDate = !autosave.unsaved();
  return (
    <ConfirmDialog
      title={onlyDate ? 'Hay una fecha sin completar' : 'Hay cambios sin guardar'}
      text={
        onlyDate
          ? 'Si salís ahora, se pierde lo que escribiste en ella. Lo demás ya está guardado.'
          : 'Si salís ahora, se pierde lo último que escribiste en este CV.'
      }
      action="Salir sin guardar"
      cancel="Seguir editando"
      onConfirm={() => {
        autosave.discard();
        history.clear();
        leaveNow();
      }}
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
