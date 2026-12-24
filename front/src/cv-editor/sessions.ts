import type { BaseCv } from '@/api/client';
import type { ActionError, ActionResult } from '@/api/result';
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
  /**
   * Para lo que parte de lo guardado: guarda lo que falte de ese CV y devuelve por qué no se puede seguir, si no se
   * puede. Sin nada por guardar no hay qué esperar.
   */
  whenSaved: (id: string) => Promise<ActionError | undefined> | undefined;
  /**
   * Cambia el nombre o el idioma. El idioma sube la revisión: la próxima vez, `open` empieza otra sesión con lo que
   * traiga el servidor. Si el CV ya está abierto, sigue con la suya, y lo próximo que se guarde es un conflicto.
   */
  change: <T extends { name: string }>(id: string, request: Request<T>) => Promise<ActionResult<T>>;
  /** Borra el CV y, con él, lo que faltaba guardar. */
  remove: <T>(id: string, request: Request<T>) => Promise<ActionResult<T>>;
  /** Cuándo se guardó por última vez algún CV en esta pestaña, según el back. `0` si todavía no. */
  savedAt: () => number;
  /** Si al cerrar la página se pierde algo: falta guardarlo o está a medio escribir. */
  pending: () => boolean;
  flush: () => void;
}

type Request<T> = () => Promise<ActionResult<T>>;

const FAILED = ['retrying', 'rejected', 'conflict', 'deleted'];
export const DELETED: ActionError = {
  code: 'not_found',
  message: 'Este CV ya no existe: se borró en otra pestaña.',
  fields: {},
};
const UNSAVED: ActionError = {
  code: null,
  message: 'Este CV tiene cambios sin guardar. Volvé al CV para guardarlos, o descartalos, y probá de nuevo.',
  fields: {},
};
export const NO_NOTICES: Notices = { stranded: [], unreadable: [] };

/**
 * Las ediciones de esta pestaña, por CV. Viven fuera del editor: al salir se sigue guardando, y al volver se retoma la
 * misma, porque con «Atrás» Next muestra el contenido y la revisión de antes de editar.
 */
export function createSessions(save: SaveContent): Sessions {
  const sessions = new Map<string, EditorSession>();
  /** Los CVs con el editor en pantalla. Por id: al cambiar el nombre, la sesión es otro objeto. */
  const onScreen = new Set<string>();
  /** Mientras se borra un CV, un guardado suyo que falla no se avisa. */
  const removing = new Set<string>();
  const listeners = new Set<() => void>();
  let notices = NO_NOTICES;
  let restored = false;
  let savedAt = 0;

  function update(unreadable = notices.unreadable) {
    const stranded = [...sessions.values()].filter(
      (session) =>
        !onScreen.has(session.id) &&
        !removing.has(session.id) &&
        session.autosave.unsaved() &&
        FAILED.includes(session.autosave.state().status),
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
      async save(input) {
        const result = await save(id, input);
        if (result.ok) {
          savedAt = Math.max(savedAt, Date.parse(result.data.updatedAt));
          listeners.forEach((listener) => listener());
        }
        return result;
      },
    });
    autosave.subscribe(() => {
      storeDraft(id, sessions.get(id)!.name, autosave.draft());
      update();
    });
    const session = { id, name, document, history, autosave, exporter: createExporter(id, autosave, history) };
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
      onScreen.add(session.id);
      update();
      return () => {
        onScreen.delete(session.id);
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
    whenSaved(id) {
      const autosave = sessions.get(id)?.autosave;
      if (!autosave?.pending()) return undefined;
      return autosave.finish().then((status) => {
        if (status === 'saved') return undefined;
        return status === 'deleted' ? DELETED : UNSAVED;
      });
    },
    async change(id, request) {
      const result = await request();
      const session = sessions.get(id);
      if (result.ok && session) {
        const { name } = result.data;
        sessions.set(id, { ...session, name });
        const draft = session.autosave.draft();
        if (draft) storeDraft(id, name, draft);
        update();
      }
      return result;
    },
    async remove(id, request) {
      removing.add(id);
      update();
      try {
        const result = await request();
        if (result.ok) {
          sessions.get(id)?.autosave.stop();
          sessions.delete(id);
          storeDraft(id, '', undefined);
          update(notices.unreadable.filter((draft) => draft.id !== id));
        }
        return result;
      } finally {
        removing.delete(id);
        update();
      }
    },
    savedAt: () => savedAt,
    pending: () =>
      [...sessions.values()].some(({ autosave, history }) => autosave.pending() || history.hasUnfinished()),
    flush: () => sessions.forEach(({ autosave }) => autosave.flush()),
  };
}
