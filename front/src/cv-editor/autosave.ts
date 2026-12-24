import type { CvContent, SavedCvContent } from '@/api/client';
import type { ProblemCode } from '@/api/problem';
import { failure, type ActionError, type ActionResult } from '@/api/result';
import type { CvDocument } from './document';

export type SaveContent = (input: { revision: number; content: CvContent }) => Promise<ActionResult<SavedCvContent>>;

export interface SaveState {
  /**
   * `retrying`: falló y se reintenta solo. `rejected`: el back no acepta el documento hasta que se corrija.
   * `conflict`: el CV cambió en otra pestaña y ya no se guarda.
   */
  status: 'saved' | 'saving' | 'retrying' | 'rejected' | 'conflict';
  message?: string;
  /** El documento al que se refieren `warnings` y `errors`. */
  checked: CvContent;
  /** Campos con formato inválido, que se guardaron igual. */
  warnings: string[];
  /** Texto por campo de los que el back rechazó. */
  errors: Record<string, string>;
}

export interface Autosave {
  state: () => SaveState;
  subscribe: (listener: () => void) => () => void;
  /** Empieza a seguir el documento. Lo que devuelve lo corta, y guarda en el momento lo que falte. */
  start: () => () => void;
  unsaved: () => boolean;
  /** Guarda sin esperar la pausa. */
  flush: () => void;
  retry: () => void;
  /** Da por perdido lo que no se guardó. */
  discard: () => void;
}

const PAUSE_MS = 800;
const RETRY_MS = [2_000, 5_000, 10_000, 30_000];

/** Mandar lo mismo otra vez daría el mismo error: se espera a que el documento cambie. */
const REJECTIONS: (ProblemCode | null)[] = ['validation_failed', 'bad_request', 'payload_too_large', 'not_found'];

export function createAutosave({
  document,
  revision,
  warnings,
  save,
  onSaved,
}: {
  document: CvDocument;
  revision: number;
  warnings: string[];
  save: SaveContent;
  onSaved?: (saved: { content: CvContent; revision: number; warnings: string[] }) => void;
}): Autosave {
  let saved = document.current();
  /** Lo que se mandó y todavía no se sabe si entró. Se repite igual hasta saberlo: el back reconoce la repetición. */
  let unconfirmed: CvContent | undefined;
  let inFlight = false;
  let failures = 0;
  let running = false;
  let discarded = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let state: SaveState = { status: 'saved', checked: saved, warnings, errors: {} };
  const listeners = new Set<() => void>();

  function publish(change: Partial<SaveState>) {
    state = { ...state, message: undefined, ...change };
    listeners.forEach((listener) => listener());
  }

  const unsaved = () => !discarded && (unconfirmed !== undefined || document.current() !== saved);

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
    if (inFlight || state.status === 'conflict' || !unsaved()) return;
    cancelTimer();
    const content = (unconfirmed ??= document.current());
    inFlight = true;
    let result: ActionResult<SavedCvContent>;
    try {
      result = await save({ revision, content });
    } catch (error) {
      result = failure(error);
    }
    inFlight = false;
    if (result.ok) confirm(content, result.data);
    else fail(content, result.error);
  }

  function confirm(content: CvContent, data: SavedCvContent) {
    unconfirmed = undefined;
    failures = 0;
    saved = content;
    revision = data.revision;
    const fields = data.warnings.map(({ field }) => field);
    onSaved?.({ content, revision, warnings: fields });
    publish({ status: unsaved() ? 'saving' : 'saved', checked: content, warnings: fields, errors: {} });
    sendIfPauseEnded();
  }

  function fail(content: CvContent, error: ActionError) {
    if (error.code === 'conflict') {
      cancelTimer();
      publish({ status: 'conflict' });
    } else if (REJECTIONS.includes(error.code)) {
      unconfirmed = undefined;
      publish({ status: 'rejected', message: error.message, checked: content, warnings: [], errors: error.fields });
      if (document.current() !== content) sendIfPauseEnded();
    } else {
      publish({ status: 'retrying', message: error.message });
      if (running) sendAfter(RETRY_MS[Math.min(failures++, RETRY_MS.length - 1)]!);
    }
  }

  /** Con un temporizador en marcha todavía se está tipeando: manda él. */
  function sendIfPauseEnded() {
    if (timer === undefined) void send();
  }

  function onChange() {
    if (state.status === 'conflict') return;
    if (state.status !== 'retrying') publish({ status: unsaved() ? 'saving' : 'saved' });
    sendAfter(PAUSE_MS);
  }

  return {
    state: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    start() {
      running = true;
      const unsubscribe = document.subscribe(onChange);
      return () => {
        running = false;
        unsubscribe();
        cancelTimer();
        void send();
      };
    },
    unsaved,
    flush: () => void send(),
    retry() {
      if (state.status === 'retrying') publish({ status: 'saving' });
      void send();
    },
    discard() {
      discarded = true;
      cancelTimer();
    },
  };
}
