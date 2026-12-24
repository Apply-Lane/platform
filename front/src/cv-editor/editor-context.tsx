'use client';

import { createContext, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import type { CvContent, Language } from '@/api/client';
import type { Autosave, SaveState } from './autosave';
import type { EditorSession } from './session';

interface Editor {
  content: CvContent;
  change: (update: (content: CvContent) => CvContent) => void;
  language: Language;
  autosave: Autosave;
  save: SaveState;
  /** Antes de hidratar, lo que se tipea se perdería: los campos son de solo lectura hasta entonces. */
  ready: boolean;
}

const EditorContext = createContext<Editor | null>(null);

const never = () => () => {};

export function EditorProvider({
  session: { document, autosave },
  language,
  children,
}: {
  session: EditorSession;
  language: Language;
  children: ReactNode;
}) {
  const content = useSyncExternalStore(document.subscribe, document.current, document.current);
  const save = useSyncExternalStore(autosave.subscribe, autosave.state, autosave.state);
  const ready = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  useEffect(() => autosave.start(), [autosave]);

  const editor = useMemo(
    () => ({ content, change: document.change, language, autosave, save, ready }),
    [content, document, language, autosave, save, ready],
  );
  return <EditorContext.Provider value={editor}>{children}</EditorContext.Provider>;
}

export function useEditor(): Editor {
  const editor = useContext(EditorContext);
  if (!editor) throw new Error('useEditor va dentro de <EditorProvider>');
  return editor;
}

/** Una sección del CV y cómo cambiarla. Lo demás del documento queda igual. */
export function useSection<Key extends keyof CvContent>(key: Key) {
  const { content, change } = useEditor();
  const update = (next: (section: CvContent[Key]) => CvContent[Key]) =>
    change((current) => ({ ...current, [key]: next(current[key]) }));
  return [content[key], update] as const;
}

/**
 * El problema de un campo, si lo hay: `contact.email`, `contact.links.0.url`. `warning` es el texto para cuando el
 * formato no es válido. Si el campo cambió desde el último guardado, no se sabe todavía y no se marca.
 */
export function useFieldProblem(path: string, warning?: string): string | undefined {
  const { content, save } = useEditor();
  if (valueAt(content, path) !== valueAt(save.checked, path)) return undefined;
  const field = `content.${path}`;
  return save.errors[field] ?? (save.warnings.includes(field) ? warning : undefined);
}

function valueAt(content: CvContent, path: string): unknown {
  return path
    .split('.')
    .reduce<unknown>((value, key) => (value as Record<string, unknown> | undefined)?.[key], content);
}
