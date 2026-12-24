'use client';

import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { BaseCv, CvContent, Language } from '@/api/client';
import type { SaveState } from './autosave';
import { useCvSessions } from './cv-sessions';
import { useFresh } from './items/fresh-context';
import { reveal } from './reveal';
import type { EditorSession } from './sessions';

interface Editor {
  content: CvContent;
  change: (update: (content: CvContent) => CvContent) => void;
  language: Language;
  session: EditorSession;
  save: SaveState;
  /** Antes de hidratar, lo que se tipea se perdería: los campos son de solo lectura hasta entonces. */
  ready: boolean;
}

const EditorContext = createContext<Editor | null>(null);

const never = () => () => {};

const visited = new Set<string>();

/** Con «Atrás» o «Adelante» no: ahí la página vuelve a donde estaba (`use-scroll-memory.ts`). Al recargar, sí. */
function isFirstVisit() {
  const entry = 'navigation' in window ? window.navigation.currentEntry?.key : undefined;
  if (!entry) return true;
  const first = !visited.has(entry);
  visited.add(entry);
  return first;
}

export function EditorProvider({
  session,
  cv,
  children,
}: {
  session: EditorSession;
  /** Lo que trajo el servidor. */
  cv: BaseCv;
  children: ReactNode;
}) {
  const { document, history, autosave } = session;
  const { enter } = useCvSessions();
  const { language } = cv;
  // Al hidratar se muestra lo mismo que el HTML del servidor, aunque la sesión ya haya retomado un borrador.
  const [initial] = useState<SaveState>(() => ({
    status: 'saved',
    checked: cv.content,
    warnings: cv.warnings,
    errors: {},
  }));
  const content = useSyncExternalStore(document.subscribe, document.current, () => initial.checked);
  const save = useSyncExternalStore(autosave.subscribe, autosave.state, () => initial);
  const ready = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  useEffect(() => enter(session), [enter, session]);
  // Un link puede llevar a un elemento: `/base-cvs/<id>#experience.0.role`. Hasta hidratar puede faltar un borrador.
  useEffect(() => {
    if (ready && isFirstVisit()) reveal(window.location.hash.slice(1));
  }, [ready]);

  const editor = useMemo(
    () => ({ content, change: history.change, language, session, save, ready }),
    [content, history, language, session, save, ready],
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

interface FieldMessages {
  /** Qué decir si el back avisa que el valor no es válido. */
  warning?: string;
  /** Qué decir si el back avisa que falta. En un elemento recién agregado espera a que se salga de él. */
  missing?: string;
  /** De qué dato depende el aviso, si no es solo del campo. */
  comparing?: string;
}

export interface FieldProblem {
  message: string;
  /** Es un aviso: el valor se guardó igual. */
  isSaved: boolean;
}

/**
 * El problema de un campo, si lo hay: `contact.email`, `contact.links.0.url`. Si cambió desde el último guardado, no se
 * sabe todavía y no se marca.
 */
export function useFieldProblem(
  path: string,
  { warning, missing, comparing = path }: FieldMessages,
): FieldProblem | undefined {
  const { content, save } = useEditor();
  const fresh = useFresh();
  if (valueAt(content, comparing) !== valueAt(save.checked, comparing)) return undefined;
  const field = `content.${path}`;
  if (save.errors[field]) return { message: save.errors[field], isSaved: false };
  const code = save.warnings.find((candidate) => candidate.field === field)?.code;
  const message = code === 'required' ? !fresh && missing : code && warning;
  return message ? { message, isSaved: true } : undefined;
}

function valueAt(content: CvContent, path: string): unknown {
  return path
    .split('.')
    .reduce<unknown>((value, key) => (value as Record<string, unknown> | undefined)?.[key], content);
}
