'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Skeleton } from '@/ui/skeleton';
import { useEditor } from '../editor-context';
import { showPaper, type PaperSize } from './paper';
import { forwardKeys } from './forward-keys';
import { UntitledSections } from './untitled-sections';
import { PREVIEW_URL, usePaper } from './use-paper';

const SHELL_RETRY_MS = 3_000;

const EMPTY_PAPER = /<main[^>]*><\/main>/;

const PROBLEMS = {
  unavailable: 'La vista previa no muestra tus últimos cambios. Se actualiza sola cuando pueda.',
  too_long: 'La vista previa no muestra tus últimos cambios: hay un texto demasiado largo. Acortá el campo marcado.',
  invalid: 'La vista previa no muestra tus últimos cambios: hay un dato que no es válido. Corregí el campo marcado.',
};

export function CvPreview() {
  const { content, language } = useEditor();
  const { html, problem } = usePaper(content, language);
  const { frame, paper, attempt, onLoad } = useShell();
  const [column, columnWidth] = useWidth();
  const [size, setSize] = useState<PaperSize>();

  useEffect(() => {
    if (!paper || html === undefined) return;
    return showPaper(paper, html, setSize);
  }, [paper, html]);

  useEffect(() => paper && forwardKeys(paper), [paper]);

  const scale = size && columnWidth ? columnWidth / size.width : undefined;
  const empty = html !== undefined && EMPTY_PAPER.test(html);
  const pages = (size?.pageStarts.length ?? 0) + 1;

  return (
    <section aria-labelledby="cv-preview-title" className="flex min-h-0 min-w-0 flex-col gap-100">
      <div className="flex flex-wrap items-baseline justify-between gap-x-200">
        <h2 id="cv-preview-title" className="title-2 text-text-primary">
          Vista previa
        </h2>
        {pages > 1 && <p className="body-6 text-text-tertiary">{pages} páginas</p>}
      </div>
      <p role="status" className="body-6 text-text-tertiary empty:-mt-100">
        {problem && PROBLEMS[problem]}
      </p>
      <UntitledSections />
      <div
        role="group"
        aria-label="Papel del CV"
        tabIndex={0}
        // El lugar de la barra queda siempre: si no, aparecer achica el papel, deja de hacer falta, y vuelta a empezar.
        className={`min-h-0 overflow-y-auto rounded-r8 border border-border-primary [scrollbar-gutter:stable] focus-ring ${scale ? 'bg-surface-paper' : ''}`}
      >
        <div
          ref={column}
          className="relative overflow-hidden"
          style={scale ? { height: size!.height * scale } : undefined}
        >
          {!scale && <Skeleton className="h-[680px] w-full" />}
          <iframe
            key={attempt}
            ref={frame}
            onLoad={onLoad}
            src={PREVIEW_URL}
            title="Vista previa del CV"
            sandbox="allow-same-origin"
            tabIndex={-1}
            className={`absolute top-0 left-0 origin-top-left bg-surface-paper ${scale ? '' : 'invisible'}`}
            style={scale ? { width: size!.width, height: size!.height, transform: `scale(${scale})` } : undefined}
          />
          {scale && empty && (
            <p className="absolute inset-x-0 top-0 p-400 text-center body-6 text-text-on-paper-muted">
              El papel está vacío. Lo que cargues aparece acá.
            </p>
          )}
          {scale &&
            size!.pageStarts.map((top, index) => (
              <div
                key={index}
                aria-hidden="true"
                className="absolute inset-x-0 border-t border-dashed border-text-on-paper-muted"
                style={{ top: top * scale }}
              >
                <span className="absolute right-50 bottom-0 caption-5 text-text-on-paper-muted">Pág. {index + 2}</span>
              </div>
            ))}
        </div>
      </div>
    </section>
  );
}

/** El iframe con los estilos y la tipografía del papel. Si se vuelve a cargar, `paper` es otro documento. */
function useShell() {
  const frame = useRef<HTMLIFrameElement>(null);
  const [paper, setPaper] = useState<Document>();
  const [attempt, setAttempt] = useState(0);
  const retry = useRef<ReturnType<typeof setTimeout>>(undefined);

  const check = useCallback(() => {
    clearTimeout(retry.current);
    const loaded = frame.current?.contentDocument;
    if (loaded?.querySelector('style')) {
      setPaper(loaded);
      return;
    }
    setPaper(undefined);
    retry.current = setTimeout(() => setAttempt((current) => current + 1), SHELL_RETRY_MS);
  }, []);

  useEffect(() => {
    // Con el HTML del servidor, el iframe puede terminar de cargar antes de que React escuche `onLoad`.
    const loaded = frame.current?.contentDocument;
    if (loaded?.readyState === 'complete' && loaded.querySelector('style')) check();
    return () => clearTimeout(retry.current);
  }, [attempt, check]);

  return { frame, paper, attempt, onLoad: check };
}

function useWidth() {
  const [width, setWidth] = useState<number>();
  const observer = useRef<ResizeObserver>(undefined);
  const ref = useCallback((element: HTMLDivElement | null) => {
    observer.current?.disconnect();
    if (!element) return;
    observer.current = new ResizeObserver(([entry]) => setWidth(entry!.contentRect.width));
    observer.current.observe(element);
  }, []);
  return [ref, width] as const;
}
