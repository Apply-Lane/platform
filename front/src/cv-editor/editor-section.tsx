import { useId, type ReactNode } from 'react';
import type { CvContent } from '@/api/client';

export function EditorSection({
  path,
  title,
  children,
}: {
  /** Su clave en el documento: `experience`. */
  path: keyof CvContent;
  title: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} data-path={path} tabIndex={-1} className="flex flex-col gap-200 focus-ring card">
      <h2 id={id} className="title-2 text-text-primary">
        {title}
      </h2>
      {children}
    </section>
  );
}
