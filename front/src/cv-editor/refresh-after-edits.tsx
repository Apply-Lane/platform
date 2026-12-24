'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useCvSessions } from './cv-sessions';

/**
 * Va en una página que muestra datos de un CV. Con «Atrás», Next la muestra como se cargó: si después se guardó un CV,
 * la pide de nuevo. `loadedAt` es de antes de leer los datos.
 */
export function RefreshAfterEdits({ loadedAt }: { loadedAt: number }) {
  const sessions = useCvSessions();
  const savedAt = useSyncExternalStore(sessions.subscribe, sessions.savedAt, () => 0);
  const requestedFor = useRef(0);
  const router = useRouter();

  useEffect(() => {
    // `savedAt` es del reloj del back y `loadedAt` del de Next: si el del back adelanta, la nueva también parece vieja.
    if (savedAt <= loadedAt || savedAt === requestedFor.current) return;
    requestedFor.current = savedAt;
    router.refresh();
  }, [savedAt, loadedAt, router]);

  return null;
}
