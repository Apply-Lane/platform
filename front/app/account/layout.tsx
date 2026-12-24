import type { ReactNode } from 'react';
import { AccountTabs } from '@/account/account-tabs';
import { areaForPath } from '@/shell/areas';
import { PageHeader } from '@/ui/page-header';

const area = areaForPath('/account');

export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <PageHeader title={area.label} description={area.description} />
      <AccountTabs />
      {children}
    </>
  );
}
