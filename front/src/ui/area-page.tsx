import type { ReactNode } from 'react';
import type { Area } from '@/shell/areas';
import { Button } from './button';
import { EmptyState } from './empty-state';
import { PageHeader } from './page-header';

export function AreaPage({ area, actions, children }: { area: Area; actions?: ReactNode; children?: ReactNode }) {
  return (
    <>
      <PageHeader title={area.label} description={area.description} />
      <EmptyState
        icon={area.icon}
        title={area.empty.title}
        text={area.empty.text}
        actions={actions ?? <Button disabled>{area.primaryAction}</Button>}
      />
      {children}
    </>
  );
}
