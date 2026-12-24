import type { BaseCv, CvContent } from '@/api/client';
import { describeError } from '@/api/problem';
import { MAX_UPLOAD_BYTES } from '@/files/upload';
import { createAutosave, type Autosave, type Draft, type SaveContent } from './autosave';
import { createDocument, type CvDocument } from './document';

export interface EditorSession {
  id: string;
  name: string;
  /** Dónde se edita. Falta hasta que el editor aparece en pantalla. */
  path?: string;
  document: CvDocument;
  autosave: Autosave;
}

export interface Sessions {
  /** La sesión que ya había de ese CV, o una nueva con lo que trajo el servidor. */
  open: (cv: BaseCv, save: SaveContent) => EditorSession;
  /** El editor está en pantalla. Lo que devuelve avisa que ya no. */
  enter: (session: EditorSession) => () => void;
  discard: (session: EditorSession) => void;
  /** Las que tienen algo que no se pudo guardar y cuyo editor no está en pantalla. */
  stranded: () => readonly EditorSession[];
  subscribe: (listener: () => void) => () => void;
  unsaved: () => boolean;
  flush: () => void;
}

const FAILED = ['retrying', 'rejected', 'conflict', 'outdated'];

/**
 * Las ediciones de esta pestaña, por CV. Viven fuera del editor: al salir se sigue guardando, y al volver se retoma la
 * misma, porque con «Atrás» Next muestra el contenido y la revisión de antes de editar.
 */
export function createSessions(): Sessions {
  const sessions = new Map<string, EditorSession>();
  const onScreen = new Set<EditorSession>();
  const listeners = new Set<() => void>();
  let stranded: readonly EditorSession[] = [];

  function update() {
    const next = [...sessions.values()].filter(
      (session) =>
        !onScreen.has(session) && session.autosave.unsaved() && FAILED.includes(session.autosave.state().status),
    );
    if (next.length === stranded.length && next.every((session, index) => session === stranded[index])) return;
    stranded = next;
    listeners.forEach((listener) => listener());
  }

  function create(cv: BaseCv, save: SaveContent): EditorSession {
    const document = createDocument(cv.content);
    const autosave = createAutosave({
      document,
      revision: cv.revision,
      warnings: cv.warnings.map(({ field }) => field),
      save: async (input) => (isTooBig(input.content) ? tooBig() : save(input)),
    });
    autosave.subscribe(() => {
      storeDraft(cv.id, autosave.draft());
      update();
    });
    return { id: cv.id, name: cv.name, document, autosave };
  }

  return {
    open(cv, save) {
      const existing = sessions.get(cv.id);
      if (existing && (!existing.autosave.idle() || existing.autosave.revision() >= cv.revision)) return existing;
      const session = create(cv, save);
      sessions.set(cv.id, session);
      return session;
    },
    enter(session) {
      onScreen.add(session);
      if (!session.path) {
        session.path = window.location.pathname;
        const draft = readDraft(session.id);
        if (draft) session.autosave.resume(draft);
      }
      update();
      return () => {
        onScreen.delete(session);
        session.autosave.flush();
        update();
      };
    },
    discard(session) {
      const { status } = session.autosave.state();
      session.autosave.discard();
      storeDraft(session.id, undefined);
      // Lo último que esta sesión conoce ya no es lo que hay guardado: la próxima arranca de lo que traiga el servidor.
      if (status === 'conflict') sessions.delete(session.id);
      update();
    },
    stranded: () => stranded,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    unsaved: () => [...sessions.values()].some(({ autosave }) => autosave.unsaved()),
    flush: () => sessions.forEach(({ autosave }) => autosave.flush()),
  };
}

/** Next corta una acción más grande con un error que no dice por qué, y se reintentaría para siempre. */
function isTooBig(content: CvContent) {
  return new TextEncoder().encode(JSON.stringify(content)).length > MAX_UPLOAD_BYTES;
}

function tooBig() {
  return {
    ok: false as const,
    error: { ...describeError({ code: 'payload_too_large' }), code: 'payload_too_large' as const },
  };
}

const draftKey = (id: string) => `cv-draft:${id}`;

/** Sobrevive a recargar la página, no a cerrar la pestaña. */
function storeDraft(id: string, draft: Draft | undefined) {
  try {
    // Primero se borra: si el nuevo no entra, no tiene que quedar uno viejo.
    sessionStorage.removeItem(draftKey(id));
    if (draft) sessionStorage.setItem(draftKey(id), JSON.stringify(draft));
  } catch {
    // Sin lugar o sin permiso, el borrador queda solo en memoria.
  }
}

function readDraft(id: string): Draft | undefined {
  try {
    const stored = sessionStorage.getItem(draftKey(id));
    return stored ? (JSON.parse(stored) as Draft) : undefined;
  } catch {
    return undefined;
  }
}
