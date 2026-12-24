import type { CvContent } from '@/api/client';
import type { CvDocument } from '../document';
import { differenceBetween } from './difference';

/** Sin escribir por este tiempo, lo próximo es otro paso. */
const PAUSE_MS = 1_000;
/** Los documentos comparten lo que no cambió: un paso ocupa lo que se editó, no el CV entero. */
const LIMIT = 200;

export interface HistoryState {
  canUndo: boolean;
  canRedo: boolean;
}

/** A dónde llevar el foco, como lo recibe `reveal`. */
export interface Affected {
  target: string;
  caret?: number;
}

interface Step {
  /** El documento al que se vuelve. */
  content: CvContent;
  /** El elemento que se movió. Entre dos vecinos, comparar los documentos no dice cuál fue. */
  moved?: string;
}

interface Unfinished {
  target: string;
  reset: () => void;
}

export interface EditHistory {
  /** Cambia el documento y lo recuerda como un paso, o como parte del anterior si se escribe de corrido. */
  change: CvDocument['change'];
  undo: () => Affected | undefined;
  redo: () => Affected | undefined;
  /** El último cambio fue mover ese elemento. */
  moved: (id: string) => void;
  /**
   * Un campo muestra algo a medio escribir, que no está en el documento: deshacer lo descarta con `reset`. Lo que
   * devuelve avisa que se completó.
   */
  unfinished: (target: string, reset: () => void) => () => void;
  /** Hay un campo así: lo que muestra no se guarda, y se pierde al salir. */
  hasUnfinished: () => boolean;
  /** Mientras el teclado compone una letra o una palabra, todo es el mismo paso. */
  compose: (composing: boolean) => void;
  /** También descarta lo que está a medio escribir. */
  clear: () => void;
  state: () => HistoryState;
  subscribe: (listener: () => void) => () => void;
}

export const NO_HISTORY: HistoryState = { canUndo: false, canRedo: false };

/** Deshacer y rehacer son cambios del documento como cualquier otro: el guardado no los distingue. */
export function createHistory(document: CvDocument): EditHistory {
  let past: (Step | Unfinished)[] = [];
  let future: Step[] = [];
  /** Aparte de `past`, que olvida lo más viejo. */
  const unfinished = new Set<Unfinished>();
  /** El campo donde se está escribiendo de corrido, y cuándo cambió por última vez. */
  let typing: { path: string; at: number } | undefined;
  let composition: 'none' | 'started' | 'going' = 'none';
  let changing = false;
  let state = NO_HISTORY;
  let hadUnfinished = false;
  const listeners = new Set<() => void>();

  function publish() {
    const next = { canUndo: past.length > 0, canRedo: future.length > 0 };
    const hasUnfinished = unfinished.size > 0;
    if (next.canUndo === state.canUndo && next.canRedo === state.canRedo && hasUnfinished === hadUnfinished) return;
    state = next;
    hadUnfinished = hasUnfinished;
    listeners.forEach((listener) => listener());
  }

  function apply(update: (content: CvContent) => CvContent) {
    changing = true;
    try {
      document.change(update);
    } finally {
      changing = false;
    }
  }

  function remember(entry: Step | Unfinished) {
    past.push(entry);
    if (past.length > LIMIT) past.shift();
  }

  function clear() {
    past = [];
    future = [];
    typing = undefined;
    unfinished.forEach(({ reset }) => reset());
    unfinished.clear();
    publish();
  }

  /** Vuelve a un paso y deja en `opposite` cómo regresar. */
  function travel(step: Step, opposite: (Step | Unfinished)[]): Affected {
    const from = document.current();
    opposite.push({ content: from, moved: step.moved });
    apply(() => step.content);
    publish();
    const { target, caret } = differenceBetween(from, step.content);
    if (step.moved) return { target: step.moved };
    return caret === undefined ? { target } : { target, caret };
  }

  // Quien cambia el documento sin pasar por acá, como descartar o retomar un borrador, lo reemplaza.
  document.subscribe(() => {
    if (!changing) clear();
  });

  return {
    change(update) {
      const before = document.current();
      apply(update);
      const after = document.current();
      const { target, kind } = differenceBetween(before, after);
      if (kind === 'none') return;

      const isTyping = kind === 'typing' || (composition !== 'none' && kind !== 'other');
      const now = Date.now();
      const continues = isTyping && typing?.path === target && (composition === 'going' || now - typing.at < PAUSE_MS);
      const last = past.at(-1);
      // Lo que se escribe encima de una selección sigue en el paso que la borró.
      typing = isTyping || kind === 'replacing' ? { path: target, at: now } : undefined;
      if (composition === 'started') composition = 'going';
      if (!continues || !last || !('content' in last)) remember({ content: before });
      else if (differenceBetween(last.content, after).kind === 'none') {
        past.pop();
        typing = undefined;
      }
      future = [];
      publish();
    },
    undo() {
      const last = past.pop();
      if (!last) return undefined;
      typing = undefined;
      if ('content' in last) return travel(last, future);
      last.reset();
      publish();
      return { target: last.target };
    },
    redo() {
      const next = future.pop();
      typing = undefined;
      return next && travel(next, past);
    },
    moved(id) {
      const last = past.at(-1);
      if (last && 'content' in last) last.moved = id;
    },
    unfinished(target, reset) {
      const entry = { target, reset };
      typing = undefined;
      future = [];
      unfinished.add(entry);
      remember(entry);
      publish();
      return () => {
        past = past.filter((other) => other !== entry);
        unfinished.delete(entry);
        publish();
      };
    },
    hasUnfinished: () => hadUnfinished,
    compose(composing) {
      composition = composing ? 'started' : 'none';
    },
    clear,
    state: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
