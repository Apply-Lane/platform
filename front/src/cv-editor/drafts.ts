import type { CvContent } from '@/api/client';
import type { Draft } from './autosave';

const PREFIX = 'cv-draft:';
const SCHEMA_VERSION: CvContent['schemaVersion'] = 1;
const LISTS = [
  'experience',
  'education',
  'projects',
  'skills',
  'languages',
  'certifications',
  'customSections',
] as const satisfies (keyof CvContent)[];

export interface StoredDraft {
  id: string;
  name?: string;
  /** Falta si lo escribió otra versión de la app y esta no lo sabe leer. */
  draft?: Draft;
}

/** Sobrevive a recargar la página, no a cerrar la pestaña. */
export function storeDraft(id: string, name: string, draft: Draft | undefined) {
  try {
    // Primero se borra: si el nuevo no entra, no tiene que quedar uno viejo.
    sessionStorage.removeItem(PREFIX + id);
    if (draft) sessionStorage.setItem(PREFIX + id, JSON.stringify({ name, ...draft }));
  } catch {
    // Sin lugar o sin permiso queda solo en memoria. Al cerrar o recargar, el navegador pregunta igual.
  }
}

export function readDrafts(): StoredDraft[] {
  try {
    return Object.keys(sessionStorage)
      .filter((key) => key.startsWith(PREFIX))
      .map((key) => ({ id: key.slice(PREFIX.length), ...parseDraft(sessionStorage.getItem(key)!) }));
  } catch {
    return [];
  }
}

function parseDraft(stored: string): Omit<StoredDraft, 'id'> {
  try {
    const { name, ...draft } = JSON.parse(stored) as Draft & { name: string };
    const contents = [draft.content, draft.settled, ...(draft.sent ? [draft.sent.content] : [])];
    const readable = Number.isInteger(draft.revision) && contents.every(isContent);
    return typeof name === 'string' ? { name, draft: readable ? draft : undefined } : {};
  } catch {
    return {};
  }
}

function isContent(value: Partial<CvContent> | undefined): boolean {
  return (
    value?.schemaVersion === SCHEMA_VERSION &&
    typeof value.contact?.fullName === 'string' &&
    Array.isArray(value.contact.links) &&
    LISTS.every((list) => Array.isArray(value[list]))
  );
}
