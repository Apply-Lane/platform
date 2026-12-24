import type { CvContent } from '@/api/client';

/** El único lugar donde vive el contenido que se edita. Cada cambio deja un documento nuevo y no toca el anterior. */
export interface CvDocument {
  current: () => CvContent;
  change: (update: (content: CvContent) => CvContent) => void;
  subscribe: (listener: () => void) => () => void;
}

export function createDocument(initial: CvContent): CvDocument {
  let content = initial;
  const listeners = new Set<() => void>();

  return {
    current: () => content,
    change(update) {
      const next = update(content);
      if (next === content) return;
      content = next;
      listeners.forEach((listener) => listener());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
