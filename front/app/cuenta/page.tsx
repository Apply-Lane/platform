import { AccountSummary } from '@/account-summary';
import { loadLocalAccount } from '@/api/client';
import { api } from '@/api/server';
import { sectionForPath } from '@/shell/sections';
import { SectionPage } from '@/ui/section-page';

export const metadata = { title: 'Cuenta · Apply Lane' };

// Lee la cuenta del back en cada pedido: nada se resuelve en el build.
export const dynamic = 'force-dynamic';

export default async function AccountPage() {
  return (
    <SectionPage section={sectionForPath('/cuenta')}>
      <section className="flex flex-col gap-75 rounded-r16 border border-border-primary bg-surface-primary p-300">
        <h2 className="title-2 text-text-primary">Cuenta local</h2>
        <div className="body-6 text-text-tertiary">
          <AccountSummary result={await loadLocalAccount(api)} />
        </div>
      </section>
    </SectionPage>
  );
}
