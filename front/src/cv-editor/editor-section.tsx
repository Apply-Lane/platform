import { useId, type ReactNode } from 'react';

export function EditorSection({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-200 card">
      <h2 id={id} className="title-2 text-text-primary">
        {title}
      </h2>
      {children}
    </section>
  );
}
