import type { ReactNode } from 'react';

export function InlineError({ id, children }: { id?: string; children?: ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="body-6 text-text-error">
      {children}
    </p>
  );
}
