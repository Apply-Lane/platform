import { useId, type ReactNode } from 'react';
import type { CvContent } from '@/api/client';

export function EditorSection({
  path,
  item,
  title,
  action,
  children,
}: {
  /** Dónde está en el documento: `experience`, o `customSections.0` en una que sumó el usuario. */
  path: keyof CvContent | `customSections.${number}`;
  /** El `id` del elemento, si la sección es uno solo: el resumen, o una que sumó el usuario. */
  item?: string;
  title: ReactNode;
  /** Un botón al lado del título. */
  action?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      data-path={path}
      data-item={item}
      tabIndex={-1}
      className="flex flex-col gap-200 focus-ring card"
    >
      <div className="flex items-start gap-100">
        <h2 id={id} className="mr-auto line-clamp-2 min-w-0 title-2 wrap-anywhere text-text-primary">
          {title}
        </h2>
        {/* El botón mide más que un renglón del título: no agranda la tarjeta. */}
        {action && <div className="-my-75 -mr-100">{action}</div>}
      </div>
      {children}
    </section>
  );
}
