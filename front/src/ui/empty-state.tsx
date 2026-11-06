import type { ReactNode } from 'react';
import { Icon, type IconName } from '@/shell/icons';

/** Vista de primer uso de una sección (Figma: «CVs base · primer uso», bloque Vacío). */
export function EmptyState({
  icon,
  title,
  text,
  actions,
}: {
  icon: IconName;
  title: string;
  text: string;
  actions?: ReactNode;
}) {
  return (
    <section
      aria-labelledby="empty-title"
      className="flex w-full flex-col items-center justify-center gap-100 rounded-r16 border border-border-primary bg-surface-primary px-300 py-600 text-center"
    >
      <Icon name={icon} size={28} className="text-icon-subtle" />
      <h2 id="empty-title" className="title-1 text-text-primary">
        {title}
      </h2>
      <p className="body-6 max-w-[400px] text-text-tertiary">{text}</p>
      {actions && <div className="flex gap-100 pt-100">{actions}</div>}
    </section>
  );
}
