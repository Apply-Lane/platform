import type { ReactNode } from 'react';
import { Icon, type IconName } from '@/shell/icons';

export function EmptyState({
  icon,
  title,
  text,
  actions,
  headingLevel = 2,
}: {
  icon: IconName;
  title: string;
  text: string;
  actions?: ReactNode;
  headingLevel?: 1 | 2;
}) {
  const Heading = `h${headingLevel}` as const;
  return (
    <section
      aria-labelledby="empty-title"
      className="flex w-full flex-col items-center justify-center gap-100 card py-600 text-center"
    >
      <Icon name={icon} size={28} className="text-icon-subtle" />
      <Heading id="empty-title" className="title-1 text-text-primary">
        {title}
      </Heading>
      <p className="body-6 max-w-[400px] text-text-tertiary">{text}</p>
      {actions && <div className="flex flex-wrap justify-center gap-100 pt-100">{actions}</div>}
    </section>
  );
}
