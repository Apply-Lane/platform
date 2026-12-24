'use client';

import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Icon } from '@/shell/icons';
import { Button, ButtonLink } from '@/ui/button';
import { editorPath, saveContent, type SaveContent } from './save-content';
import { saveProblem } from './save-problem';
import { createSessions, NO_NOTICES, type EditorSession, type Sessions } from './sessions';

const SessionsContext = createContext<Sessions | null>(null);

/** Va en el layout, que no se desmonta al cambiar de pantalla. */
export function CvSessionsProvider({ save = saveContent, children }: { save?: SaveContent; children: ReactNode }) {
  const [sessions] = useState(() => createSessions(save));

  useEffect(() => {
    sessions.restore();
    function onBeforeUnload(event: BeforeUnloadEvent) {
      if (!sessions.pending()) return;
      event.preventDefault();
      sessions.flush();
    }
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [sessions]);

  return (
    <SessionsContext.Provider value={sessions}>
      <PendingNotices />
      {children}
    </SessionsContext.Provider>
  );
}

export function useCvSessions(): Sessions {
  const sessions = useContext(SessionsContext);
  if (!sessions) throw new Error('useCvSessions va dentro de <CvSessionsProvider>');
  return sessions;
}

/** Avisa de lo que no se pudo guardar después de salir del editor o de recargar. */
function PendingNotices() {
  const sessions = useCvSessions();
  const { stranded, unreadable } = useSyncExternalStore(sessions.subscribe, sessions.notices, () => NO_NOTICES);

  return (
    <div role="status" className="flex flex-col gap-100 empty:-mb-300">
      {stranded.map((session) => (
        <StrandedSession key={session.id} session={session} />
      ))}
      {unreadable.map(({ id, name }) => (
        <Notice
          key={id}
          text={`No pudimos recuperar los cambios sin guardar de ${name ? `«${name}»` : 'un CV'}: se escribieron con otra versión de Apply Lane.`}
          discardLabel="Entendido"
          onDiscard={() => sessions.forgetUnreadable(id)}
        >
          <ButtonLink variant="secondary" href={editorPath(id)}>
            Ver el CV
          </ButtonLink>
        </Notice>
      ))}
    </div>
  );
}

function StrandedSession({ session: { id, name, autosave } }: { session: EditorSession }) {
  const state = useSyncExternalStore(autosave.subscribe, autosave.state, autosave.state);

  if (state.status === 'deleted') {
    return (
      <Notice
        text={`Los últimos cambios de «${name}» no se guardaron: ese CV se borró.`}
        discardLabel="Entendido"
        onDiscard={autosave.discard}
      />
    );
  }

  return (
    <Notice
      text={`Hay cambios sin guardar en «${name}». ${saveProblem(state) ?? ''}`}
      discardLabel="Descartar cambios"
      onDiscard={autosave.discard}
    >
      {state.status === 'retrying' && (
        <Button variant="secondary" onClick={autosave.retry}>
          Reintentar
        </Button>
      )}
      <ButtonLink variant="secondary" href={editorPath(id)}>
        Volver al CV
      </ButtonLink>
    </Notice>
  );
}

function Notice({
  text,
  discardLabel,
  onDiscard,
  children,
}: {
  text: string;
  discardLabel: string;
  onDiscard: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-200 gap-y-100 card">
      <div className="flex min-w-0 flex-1 basis-[320px] items-center gap-75 body-6 text-text-error">
        <Icon name="warning" size={16} className="shrink-0" />
        <p className="min-w-0 wrap-break-word">{text}</p>
      </div>
      <div className="flex flex-wrap gap-75">
        {children}
        <Button variant="danger" onClick={onDiscard}>
          {discardLabel}
        </Button>
      </div>
    </div>
  );
}
