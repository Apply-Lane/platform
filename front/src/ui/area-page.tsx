import type { ReactNode } from 'react';
import type { Area } from '@/shell/areas';
import { Button, ButtonLink } from './button';
import { EmptyState } from './empty-state';
import { PageHeader } from './page-header';

export function AreaPage({ area, actions, children }: { area: Area; actions?: ReactNode; children?: ReactNode }) {
  return (
    <>
      <PageHeader title={area.label} description={area.description} />
      <AreaEmptyState area={area} actions={actions} />
      {children}
    </>
  );
}

export function AreaEmptyState({ area, actions }: { area: Area; actions?: ReactNode }) {
  return (
    <EmptyState
      icon={area.icon}
      title={area.empty.title}
      text={area.empty.text}
      actions={
        actions ??
        (area.primaryActionHref ? (
          <ButtonLink variant="secondary" href={area.primaryActionHref}>
            {area.primaryAction}
          </ButtonLink>
        ) : (
          <Button disabled>{area.primaryAction}</Button>
        ))
      }
    />
  );
}
