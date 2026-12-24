'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef } from 'react';
import { Button } from '@/ui/button';
import type { Autosave } from './autosave';
import { useEditor } from './editor-context';

/** Lo que se espera a que termine un guardado antes de preguntar: casi siempre alcanza. */
const GRACE_MS = 500;

/** Al salir con cambios sin guardar, primero los guarda; si no puede, avisa antes de salir. */
export function LeaveGuard() {
  const { autosave } = useEditor();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const leaving = useRef<() => void>(undefined);

  const attempt = useCallback(
    (leave: () => void) => {
      leaving.current = leave;
      autosave.flush();
      const ask = () => {
        if (leaving.current === leave && !dialog.current?.open) dialog.current?.showModal();
      };
      if (hasFailed(autosave)) ask();
      else setTimeout(ask, GRACE_MS);
    },
    [autosave],
  );

  const leaveNow = useCallback(() => {
    const leave = leaving.current;
    leaving.current = undefined;
    dialog.current?.close();
    leave?.();
  }, []);

  useEffect(
    () =>
      autosave.subscribe(() => {
        if (leaving.current && !autosave.unsaved()) leaveNow();
      }),
    [autosave, leaveNow],
  );

  useEffect(() => {
    function onBeforeUnload(event: BeforeUnloadEvent) {
      if (!autosave.unsaved()) return;
      event.preventDefault();
      autosave.flush();
    }

    function onClick(event: MouseEvent) {
      const url = navigationUrl(event);
      if (!url || !autosave.unsaved()) return;
      event.preventDefault();
      event.stopPropagation();
      attempt(() => router.push(url));
    }

    // «Atrás» y «Adelante». Donde no se puede frenar, el editor guarda lo que falta al cerrarse.
    const navigation = 'navigation' in window ? window.navigation : undefined;
    function onNavigate(event: NavigateEvent) {
      if (event.navigationType !== 'traverse' || !event.cancelable || !autosave.unsaved()) return;
      const { key } = event.destination;
      event.preventDefault();
      attempt(() => navigation?.traverseTo(key));
    }

    window.addEventListener('beforeunload', onBeforeUnload);
    // En la captura, para llegar antes que el <Link> de cualquier parte de la app.
    window.addEventListener('click', onClick, { capture: true });
    navigation?.addEventListener('navigate', onNavigate);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      window.removeEventListener('click', onClick, { capture: true });
      navigation?.removeEventListener('navigate', onNavigate);
    };
  }, [autosave, attempt, router]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="leave-title"
      aria-describedby="leave-text"
      onClose={() => {
        leaving.current = undefined;
      }}
      className="m-auto w-[calc(100%-2*var(--space-200))] max-w-[560px] rounded-r24 p-300 text-text-primary glass backdrop:bg-surface-base/60"
    >
      <div className="flex flex-col gap-300">
        <div className="flex flex-col gap-75">
          <h2 id="leave-title" className="heading-6">
            Hay cambios sin guardar
          </h2>
          <p id="leave-text" className="body-6 text-text-secondary">
            Si salís ahora, se pierde lo último que escribiste en este CV.
          </p>
        </div>
        <div className="flex flex-wrap justify-end gap-75">
          {/* Primero, para que el diálogo le dé el foco al abrirse. */}
          <Button variant="secondary" onClick={() => dialog.current?.close()}>
            Seguir editando
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              autosave.discard();
              leaveNow();
            }}
          >
            Salir sin guardar
          </Button>
        </div>
      </div>
    </dialog>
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
