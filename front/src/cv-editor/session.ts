import type { BaseCv, CvContent } from '@/api/client';
import { createAutosave, type Autosave, type SaveContent } from './autosave';
import { createDocument, type CvDocument } from './document';

export interface EditorSession {
  document: CvDocument;
  autosave: Autosave;
}

interface Saved {
  content: CvContent;
  revision: number;
  warnings: string[];
}

/**
 * Lo último que guardó esta pestaña. Al volver con «Atrás», Next muestra la pantalla que tenía en caché, con el
 * contenido y la revisión de antes de editar.
 */
const lastSaved = new Map<string, Saved>();

export function openSession(cv: BaseCv, save: SaveContent): EditorSession {
  const fromServer = { ...cv, warnings: cv.warnings.map(({ field }) => field) };
  const remembered = lastSaved.get(cv.id);
  const { content, revision, warnings } = remembered && remembered.revision > cv.revision ? remembered : fromServer;

  const document = createDocument(content);
  const autosave = createAutosave({
    document,
    revision,
    warnings,
    save,
    onSaved: (saved) => lastSaved.set(cv.id, saved),
  });
  return { document, autosave };
}
