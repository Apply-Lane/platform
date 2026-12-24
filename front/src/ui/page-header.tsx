import type { ReactNode } from 'react';

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-200 @min-[640px]:flex-row @min-[640px]:justify-between @min-[640px]:gap-300">
      <div className="flex max-w-full min-w-0 flex-col gap-50 wrap-break-word">
        <h1 className="heading-5 text-text-primary @min-[640px]:heading-3">{title}</h1>
        <p className="body-6 max-w-[640px] text-text-tertiary">{description}</p>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-100">{actions}</div>}
    </div>
  );
}
