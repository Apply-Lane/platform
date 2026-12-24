'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useSyncExternalStore } from 'react';
import { useCvSessions } from './cv-sessions';

/**
 * Va en una página que muestra datos de un CV. Con «Atrás», Next la muestra como se cargó: si después se guardó un CV,
 * la pide de nuevo. `loadedAt` es de antes de leer los datos.
 */
export function RefreshAfterEdits({ loadedAt }: { loadedAt: number }) {
  const sessions = useCvSessions();
  const savedAt = useSyncExternalStore(sessions.subscribe, sessions.savedAt, () => 0);
  const router = useRouter();

  useEffect(() => {
    if (savedAt > loadedAt) router.refresh();
  }, [savedAt, loadedAt, router]);

  return null;
}
