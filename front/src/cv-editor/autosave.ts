import type { CvContent, SavedCvContent } from '@/api/client';
import type { ProblemCode } from '@/api/problem';
import type { ActionError, ActionResult } from '@/api/result';
import type { CvDocument } from './document';

export interface SaveState {
  /**
   * `retrying`: falló y se reintenta solo. `rejected`: el back no acepta el documento hasta que se corrija.
   * `conflict`: el CV cambió en otra pestaña y ya no se guarda. `deleted`: el CV se borró.
   */
  status: 'saved' | 'saving' | 'retrying' | 'rejected' | 'conflict' | 'deleted';
  message?: string;
  /** El documento al que se refieren `warnings` y `errors`. */
  checked: CvContent;
  /** Lo que conviene corregir y se guardó igual. */
  warnings: SavedCvContent['warnings'];
  /** Texto por campo de los que el back rechazó. */
  errors: Record<string, string>;
}

interface Sent {
  content: CvContent;
  /** El usuario lo descartó mientras viajaba: si entra, no pasa a ser `settled`. */
  discarded: boolean;
}

/** Todo lo que hace falta para seguir después de recargar la página. */
export interface Draft {
  revision: number;
  content: CvContent;
  settled: CvContent;
  sent?: Sent;
}

export interface Autosave {
  state: () => SaveState;
  subscribe: (listener: () => void) => () => void;
  /** La última revisión que se conoce. */
  revision: () => number;
  /** Si hay algo que el usuario escribió, no descartó y todavía no se guardó. */
  unsaved: () => boolean;
  /** Si falta guardar algo, también lo que quedó por reponer después de descartar. */
  pending: () => boolean;
  /** Guarda sin esperar la pausa. */
  flush: () => void;
  retry: () => void;
  /** Guarda lo que falte y espera a que no quede nada (`saved`) o a que no se pueda. */
  finish: () => Promise<SaveState['status']>;
  /** Un cambio más: el documento vuelve a lo último que el usuario dio por bueno, y se guarda si hace falta. */
  discard: () => void;
  draft: () => Draft | undefined;
  resume: (draft: Draft) => void;
  /** Otro pedido se enteró de que el CV ya no existe: deja de guardar y lo dice, como si lo hubiera visto un guardado. */
  gone: () => void;
  /** El CV se borró: no manda ni avisa nada más, tampoco lo que ya viajaba, y nadie sigue esperando a `finish`. */
  stop: () => void;
}

const PAUSE_MS = 800;
const RETRY_MS = [2_000, 5_000, 10_000];

/** Mandar lo mismo otra vez daría el mismo error: se espera a que el documento cambie. */
const REJECTIONS: (ProblemCode | null)[] = ['validation_failed', 'bad_request', 'payload_too_large'];

/** Sigue al documento mientras exista: no depende de que el editor esté en pantalla. */
export function createAutosave({
  document,
  revision,
  warnings,
  save,
}: {
  document: CvDocument;
  revision: number;
  warnings: SavedCvContent['warnings'];
  save: (input: { revision: number; content: CvContent }) => Promise<ActionResult<SavedCvContent>>;
}): Autosave {
  /** Lo que tiene el back, con sus avisos. */
  let saved = { content: document.current(), warnings };
  /** Lo último que el usuario dio por bueno: a esto vuelve al descartar. */
  let settled = saved.content;
  /** Lo que se mandó y no se sabe si entró. Se repite igual hasta saberlo: el back reconoce la repetición. */
  let sent: Sent | undefined;
  let inFlight = false;
  let stopped = false;
  let failures = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let state: SaveState = { status: 'saved', checked: saved.content, warnings, errors: {} };
  const listeners = new Set<() => void>();

  function publish(change: Partial<SaveState>) {
    if (stopped) return;
    state = { ...state, message: undefined, ...change };
    listeners.forEach((listener) => listener());
  }

  /** El CV del back ya no es el de esta sesión: no se guarda más. */
  const ended = () => stopped || state.status === 'conflict' || state.status === 'deleted';
  const unsaved = () => document.current() !== settled;
  const pending = () => sent !== undefined || document.current() !== saved.content;

  function publishProgress() {
    const status = pending() ? 'saving' : 'saved';
    publish({ status, checked: saved.content, warnings: saved.warnings, errors: {} });
  }

  function cancelTimer() {
    clearTimeout(timer);
    timer = undefined;
  }

  function sendAfter(delay: number) {
    cancelTimer();
    timer = setTimeout(() => {
      timer = undefined;
      void send();
    }, delay);
  }

  async function send() {
    if (inFlight || ended() || !pending()) return;
    cancelTimer();
    const current = (sent ??= { content: document.current(), discarded: false });
    inFlight = true;
    const result = await save({ revision, content: current.content });
    inFlight = false;
    if (ended()) return;
    if (result.ok) confirm(current, result.data);
    else fail(current, result.error);
  }

  function confirm({ content, discarded }: Sent, data: SavedCvContent) {
    if (!discarded) settled = content;
    sent = undefined;
    failures = 0;
    revision = data.revision;
    saved = { content, warnings: data.warnings };
    publishProgress();
    sendIfPauseEnded();
  }

  function end(status: 'conflict' | 'deleted') {
    cancelTimer();
    sent = undefined;
    // Lo que tiene el back ya no es de esta sesión: lo único que puede faltar es lo que escribió el usuario.
    saved = { content: settled, warnings: [] };
    publish({ status });
  }

  function fail({ content }: Sent, error: ActionError) {
    if (error.code === 'conflict' || error.code === 'not_found') {
      end(error.code === 'conflict' ? 'conflict' : 'deleted');
    } else if (REJECTIONS.includes(error.code)) {
      sent = undefined;
      if (document.current() === content) {
        publish({ status: 'rejected', message: error.message, checked: content, warnings: [], errors: error.fields });
      } else {
        // El rechazo es de un documento que ya cambió: el nuevo puede estar bien.
        publishProgress();
        sendIfPauseEnded();
      }
    } else {
      publish({ status: 'retrying', message: error.message });
      sendAfter(RETRY_MS[Math.min(failures++, RETRY_MS.length - 1)]!);
    }
  }

  /** Con un temporizador en marcha todavía se está tipeando: manda él. */
  function sendIfPauseEnded() {
    if (timer === undefined) void send();
  }

  document.subscribe(() => {
    if (ended()) return publish({});
    if (state.status === 'retrying') publish({ message: state.message });
    else if (pending()) publish({ status: 'saving' });
    // Deshacer puede volver justo a lo guardado: valen sus avisos, no los del documento que se rechazó.
    else publishProgress();
    sendAfter(PAUSE_MS);
  });

  function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  function retry() {
    if (state.status === 'retrying') publish({ status: 'saving' });
    void send();
  }

  return {
    state: () => state,
    subscribe,
    revision: () => revision,
    unsaved,
    pending,
    flush: () => void send(),
    retry,
    finish() {
      // Mandar otra vez lo rechazado daría lo mismo.
      if (state.status !== 'rejected') retry();
      return new Promise((resolve) => {
        const check = () => {
          if (state.status === 'saving') return;
          unsubscribe();
          resolve(state.status);
        };
        const unsubscribe = subscribe(check);
        check();
      });
    },
    discard() {
      if (sent) sent.discarded = true;
      document.change(() => settled);
      cancelTimer();
      if (ended()) return;
      publishProgress();
      void send();
    },
    draft: () => (pending() ? { revision, content: document.current(), settled, sent } : undefined),
    resume(draft) {
      const same = reuse(saved.content);
      revision = draft.revision;
      settled = same(draft.settled);
      const content = same(draft.content);
      // Aunque no se haya mandado, puede no ser lo que tiene el back: se manda siempre.
      sent = { content: same(draft.sent?.content ?? content), discarded: draft.sent?.discarded ?? false };
      document.change(() => content);
      publishProgress();
      void send();
    },
    gone: () => end('deleted'),
    stop() {
      publish({ status: 'deleted' });
      stopped = true;
      cancelTimer();
    },
  };
}

/** Los documentos se comparan por referencia: dos iguales tienen que ser el mismo, para no guardarlos dos veces. */
function reuse(...known: CvContent[]) {
  return (content: CvContent): CvContent => {
    const text = JSON.stringify(content);
    const found = known.find((other) => JSON.stringify(other) === text);
    if (!found) known.push(content);
    return found ?? content;
  };
}
