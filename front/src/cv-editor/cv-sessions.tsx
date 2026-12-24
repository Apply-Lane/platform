'use client';

import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Icon } from '@/shell/icons';
import { Button, ButtonLink } from '@/ui/button';
import { saveProblem } from './save-problem';
import { createSessions, type EditorSession, type Sessions } from './sessions';

interface CvSessions extends Sessions {
  /** Recarga sin preguntar: lo que falta guardar se retoma después. */
  reload: () => void;
}

const SessionsContext = createContext<CvSessions | null>(null);

const NONE: readonly EditorSession[] = [];

/** Va en el layout, que no se desmonta al cambiar de pantalla. */
export function CvSessionsProvider({ children }: { children: ReactNode }) {
  const [sessions] = useState(createSessions);
  const reloading = useRef(false);
  const [value] = useState<CvSessions>(() => ({
    ...sessions,
    reload() {
      reloading.current = true;
      window.location.reload();
    },
  }));

  useEffect(() => {
    function onBeforeUnload(event: BeforeUnloadEvent) {
      if (reloading.current || !sessions.unsaved()) return;
      event.preventDefault();
      sessions.flush();
    }
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [sessions]);

  return (
    <SessionsContext.Provider value={value}>
      <StrandedChanges />
      {children}
    </SessionsContext.Provider>
  );
}

export function useCvSessions(): CvSessions {
  const sessions = useContext(SessionsContext);
  if (!sessions) throw new Error('useCvSessions va dentro de <CvSessionsProvider>');
  return sessions;
}

/** Avisa de lo que no se pudo guardar después de salir del editor. */
function StrandedChanges() {
  const sessions = useCvSessions();
  const stranded = useSyncExternalStore(sessions.subscribe, sessions.stranded, () => NONE);

  return (
    <div role="status" className="flex flex-col gap-100 empty:-mb-300">
      {stranded.map((session) => (
        <StrandedSession key={session.id} session={session} onDiscard={() => sessions.discard(session)} />
      ))}
    </div>
  );
}

function StrandedSession({ session, onDiscard }: { session: EditorSession; onDiscard: () => void }) {
  const { name, path, autosave } = session;
  const state = useSyncExternalStore(autosave.subscribe, autosave.state, autosave.state);

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-200 gap-y-100 card">
      <div className="flex min-w-0 flex-1 basis-[320px] items-center gap-75 body-6 text-text-error">
        <Icon name="warning" size={16} className="shrink-0" />
        <p className="min-w-0 wrap-break-word">
          Hay cambios sin guardar en «{name}». {saveProblem(state)}
        </p>
      </div>
      <div className="flex flex-wrap gap-75">
        {state.status === 'retrying' && (
          <Button variant="secondary" onClick={autosave.retry}>
            Reintentar
          </Button>
        )}
        <ButtonLink variant="secondary" href={path!}>
          Volver al CV
        </ButtonLink>
        <Button variant="danger" onClick={onDiscard}>
          Descartar cambios
        </Button>
      </div>
    </div>
  );
}
