import { unstable_isUnrecognizedActionError as isUnrecognizedAction } from 'next/navigation';
import type { CvContent, SavedCvContent } from '@/api/client';
import type { ProblemCode } from '@/api/problem';
import { failure, type ActionError, type ActionResult } from '@/api/result';
import type { CvDocument } from './document';

export type SaveContent = (input: { revision: number; content: CvContent }) => Promise<ActionResult<SavedCvContent>>;

export interface SaveState {
  /**
   * `retrying`: falló y se reintenta solo. `rejected`: el back no acepta el documento hasta que se corrija.
   * `conflict`: el CV cambió en otra pestaña y ya no se guarda. `outdated`: la app se actualizó y hay que recargar.
   */
  status: 'saved' | 'saving' | 'retrying' | 'rejected' | 'conflict' | 'outdated';
  message?: string;
  /** El documento al que se refieren `warnings` y `errors`. */
  checked: CvContent;
  /** Lo que conviene corregir y se guardó igual. */
  warnings: SavedCvContent['warnings'];
  /** Texto por campo de los que el back rechazó. */
  errors: Record<string, string>;
}

/** Lo que falta guardar, para retomarlo después de recargar la página. */
export interface Draft {
  /** Sobre qué revisión se escribió. */
  revision: number;
  content: CvContent;
  /** Lo que se mandó y todavía no se sabe si entró. */
  unconfirmed?: CvContent;
}

export interface Autosave {
  state: () => SaveState;
  subscribe: (listener: () => void) => () => void;
  /** La última revisión que se conoce. */
  revision: () => number;
  /** Si hay algo que el usuario escribió, no descartó y todavía no se guardó. */
  unsaved: () => boolean;
  /** Si no queda nada por hablar con el back, tampoco para resolver un descarte. */
  idle: () => boolean;
  /** Guarda sin esperar la pausa. */
  flush: () => void;
  retry: () => void;
  /** Vuelve a lo último que se guardó. Lo que se escriba después se guarda como siempre. */
  discard: () => void;
  draft: () => Draft | undefined;
  resume: (draft: Draft) => void;
}

const PAUSE_MS = 800;
const RETRY_MS = [2_000, 5_000, 10_000, 30_000];
/** Más que el límite del servidor de Next con el back: solo vence si es él quien no responde. */
const TIMEOUT_MS = 15_000;

/** Mandar lo mismo otra vez daría el mismo error: se espera a que el documento cambie. */
const REJECTIONS: (ProblemCode | null)[] = ['validation_failed', 'bad_request', 'payload_too_large', 'not_found'];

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
  save: SaveContent;
}): Autosave {
  /** Lo último que confirmó el back, con sus avisos. */
  let saved = { content: document.current(), warnings };
  /** Lo último que el usuario da por resuelto: lo que se guardó, o a lo que volvió al descartar. */
  let settled = saved.content;
  /** Lo que se mandó y todavía no se sabe si entró. Se repite igual hasta saberlo: el back reconoce la repetición. */
  let unconfirmed: CvContent | undefined;
  /** Lo mismo, pero el usuario lo descartó: no se vuelve a mandar, salvo para saber si entró. */
  let discarded: CvContent | undefined;
  let inFlight = false;
  let failures = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let state: SaveState = { status: 'saved', checked: saved.content, warnings, errors: {} };
  const listeners = new Set<() => void>();

  function publish(change: Partial<SaveState>) {
    state = { ...state, message: undefined, ...change };
    listeners.forEach((listener) => listener());
  }

  const unsaved = () => document.current() !== settled;
  const pending = () => unconfirmed !== undefined || discarded !== undefined || document.current() !== saved.content;
  const stopped = () => state.status === 'conflict' || state.status === 'outdated';
  const progress = () => (pending() ? 'saving' : 'saved');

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
    if (inFlight || stopped() || !pending()) return;
    cancelTimer();
    const content = (unconfirmed ??= document.current());
    inFlight = true;
    try {
      const result = await withTimeout(save({ revision, content }));
      inFlight = false;
      if (result.ok) confirm(content, result.data);
      else fail(content, result.error);
    } catch (error) {
      inFlight = false;
      if (isUnrecognizedAction(error)) publish({ status: 'outdated' });
      else fail(content, failure(error).error);
    }
  }

  function confirm(content: CvContent, data: SavedCvContent) {
    if (document.current() !== settled) settled = content;
    unconfirmed = undefined;
    discarded = undefined;
    failures = 0;
    revision = data.revision;
    saved = { content, warnings: data.warnings };
    publish({ status: progress(), checked: content, warnings: saved.warnings, errors: {} });
    sendIfPauseEnded();
  }

  function fail(content: CvContent, error: ActionError) {
    if (error.code === 'conflict' && discarded) {
      // Puede ser que lo descartado haya entrado. Repetirlo lo dice, y con la revisión vieja no puede guardar nada.
      unconfirmed = discarded;
      discarded = undefined;
      void send();
    } else if (error.code === 'conflict') {
      cancelTimer();
      publish({ status: 'conflict' });
    } else if (REJECTIONS.includes(error.code)) {
      unconfirmed = undefined;
      if (content === discarded) discarded = undefined;
      if (document.current() === content) {
        publish({ status: 'rejected', message: error.message, checked: content, warnings: [], errors: error.fields });
      } else {
        // El rechazo es de un documento que ya cambió: el nuevo puede estar bien.
        publish({ status: progress(), checked: saved.content, warnings: saved.warnings, errors: {} });
        sendIfPauseEnded();
      }
    } else {
      // Si lo que falta es resolver un descarte, el usuario no tiene nada sin guardar.
      if (unsaved()) publish({ status: 'retrying', message: error.message });
      sendAfter(RETRY_MS[Math.min(failures++, RETRY_MS.length - 1)]!);
    }
  }

  /** Con un temporizador en marcha todavía se está tipeando: manda él. */
  function sendIfPauseEnded() {
    if (timer === undefined) void send();
  }

  document.subscribe(() => {
    if (stopped()) return publish({});
    publish(state.status === 'retrying' ? { message: state.message } : { status: progress() });
    sendAfter(PAUSE_MS);
  });

  return {
    state: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    revision: () => revision,
    unsaved,
    idle: () => !pending(),
    flush: () => void send(),
    retry() {
      if (state.status === 'retrying') publish({ status: 'saving' });
      void send();
    },
    discard() {
      discarded = unconfirmed ?? discarded;
      unconfirmed = undefined;
      settled = saved.content;
      document.change(() => saved.content);
      cancelTimer();
      if (stopped()) return;
      publish({ status: progress(), checked: saved.content, warnings: saved.warnings, errors: {} });
      void send();
    },
    draft() {
      return unsaved() ? { revision, content: document.current(), unconfirmed } : undefined;
    },
    resume(draft) {
      revision = draft.revision;
      unconfirmed = draft.unconfirmed;
      document.change(() => draft.content);
      void send();
    },
  };
}

/** Un pedido que nadie responde no falla nunca por su cuenta. */
function withTimeout<T>(request: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new TypeError('El guardado no tuvo respuesta')), TIMEOUT_MS);
    request.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}
