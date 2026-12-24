import type { BaseCv } from '@/api/client';
import { createAutosave, type Autosave } from './autosave';
import { createDocument, type CvDocument } from './document';
import { readDrafts, storeDraft, type StoredDraft } from './drafts';
import { createExporter, type Exporter } from './export/exporter';
import { createHistory, type EditHistory } from './history/history';
import type { SaveContent } from './save-content';

export interface EditorSession {
  id: string;
  name: string;
  document: CvDocument;
  history: EditHistory;
  autosave: Autosave;
  exporter: Exporter;
}

export interface Notices {
  /** Tienen algo que no se pudo guardar, y su editor no está en pantalla. */
  stranded: EditorSession[];
  /** Borradores que esta versión de la app no sabe leer. */
  unreadable: StoredDraft[];
}

export interface Sessions {
  /** La sesión que ya había de ese CV, o una nueva con lo que trajo el servidor. */
  open: (cv: BaseCv) => EditorSession;
  /** El editor está en pantalla. Lo que devuelve avisa que ya no: sigue guardando, y no queda nada para deshacer. */
  enter: (session: EditorSession) => () => void;
  /** Retoma lo que faltaba guardar antes de recargar la página, de todos los CVs. */
  restore: () => void;
  notices: () => Notices;
  subscribe: (listener: () => void) => () => void;
  forgetUnreadable: (id: string) => void;
  pending: () => boolean;
  flush: () => void;
}

const FAILED = ['retrying', 'rejected', 'conflict'];
export const NO_NOTICES: Notices = { stranded: [], unreadable: [] };

/**
 * Las ediciones de esta pestaña, por CV. Viven fuera del editor: al salir se sigue guardando, y al volver se retoma la
 * misma, porque con «Atrás» Next muestra el contenido y la revisión de antes de editar.
 */
export function createSessions(save: SaveContent): Sessions {
  const sessions = new Map<string, EditorSession>();
  const onScreen = new Set<EditorSession>();
  const listeners = new Set<() => void>();
  let notices = NO_NOTICES;
  let restored = false;

  function update(unreadable = notices.unreadable) {
    const stranded = [...sessions.values()].filter(
      (session) =>
        !onScreen.has(session) && session.autosave.unsaved() && FAILED.includes(session.autosave.state().status),
    );
    const same = (a: unknown[], b: unknown[]) => a.length === b.length && a.every((item, index) => item === b[index]);
    if (same(stranded, notices.stranded) && same(unreadable, notices.unreadable)) return;
    notices = { stranded, unreadable };
    listeners.forEach((listener) => listener());
  }

  function start({ id, name, content, revision, warnings }: Omit<BaseCv, 'language' | 'updatedAt'>): EditorSession {
    const document = createDocument(content);
    const history = createHistory(document);
    const autosave = createAutosave({
      document,
      revision,
      warnings,
      save: (input) => save(id, input),
    });
    autosave.subscribe(() => {
      storeDraft(id, name, autosave.draft());
      update();
    });
    const session = { id, name, document, history, autosave, exporter: createExporter(id, autosave) };
    sessions.set(id, session);
    return session;
  }

  return {
    open(cv) {
      const existing = sessions.get(cv.id);
      if (existing && (existing.autosave.pending() || existing.autosave.revision() >= cv.revision)) return existing;
      return start(cv);
    },
    enter(session) {
      onScreen.add(session);
      update();
      return () => {
        onScreen.delete(session);
        session.autosave.flush();
        session.history.clear();
        update();
      };
    },
    restore() {
      if (restored) return;
      restored = true;
      const unreadable: StoredDraft[] = [];
      for (const stored of readDrafts()) {
        const { id, name = '', draft } = stored;
        if (!draft) {
          unreadable.push(stored);
          continue;
        }
        const { settled: content, revision } = draft;
        const session = sessions.get(id) ?? start({ id, name, content, revision, warnings: [] });
        session.autosave.resume(draft);
      }
      update(unreadable);
    },
    notices: () => notices,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    forgetUnreadable(id) {
      const session = sessions.get(id);
      // Lo que se escribió después en ese CV se guarda en el mismo lugar, y tiene que quedar.
      storeDraft(id, session?.name ?? '', session?.autosave.draft());
      update(notices.unreadable.filter((draft) => draft.id !== id));
    },
    pending: () => [...sessions.values()].some(({ autosave }) => autosave.pending()),
    flush: () => sessions.forEach(({ autosave }) => autosave.flush()),
  };
}
