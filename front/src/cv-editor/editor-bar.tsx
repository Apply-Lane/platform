'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/** Queda a la vista al bajar. Crece con un error largo: publica su alto para lo que va justo debajo. */
export function EditorBar({ children }: { children: ReactNode }) {
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = bar.current!;
    const observer = new ResizeObserver(() =>
      element.parentElement!.style.setProperty('--editor-bar-height', `${element.offsetHeight}px`),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={bar}
      data-editor-bar
      className="sticky top-[64px] z-[5] flex min-h-[60px] items-center rounded-r24 px-200 py-75 glass-bar [--bar-gap:var(--space-300)]"
    >
      {children}
    </div>
  );
}
