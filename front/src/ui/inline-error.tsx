import type { ReactNode } from 'react';

/**
 * Error inline (§11): el texto va junto a lo que falló. Para un campo, el
 * `id` se enlaza desde el input con `aria-describedby`. Sin texto no ocupa
 * lugar.
 */
export function InlineError({ id, children }: { id?: string; children?: ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="body-6 text-text-error">
      {children}
    </p>
  );
}
