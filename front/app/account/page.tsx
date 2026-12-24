import { AccountSummary } from '@/account/account-summary';
import { loadLocalAccount } from '@/account/load';
import { loadLlmSettings } from '@/llm/load';
import { areaForPath } from '@/shell/areas';
import { ButtonLink } from '@/ui/button';
import { EmptyState } from '@/ui/empty-state';

export const metadata = { title: 'Cuenta · Apply Lane' };

// `next build` no tiene back.
export const dynamic = 'force-dynamic';

const { icon, empty, primaryAction, primaryActionHref } = areaForPath('/account');

export default async function AccountPage() {
  const [account, llm] = await Promise.all([loadLocalAccount(), loadLlmSettings()]);
  return (
    <>
      {llm.ok && !llm.data.settings && (
        <EmptyState
          icon={icon}
          title={empty.title}
          text={empty.text}
          actions={
            <ButtonLink variant="secondary" href={primaryActionHref!}>
              {primaryAction}
            </ButtonLink>
          }
        />
      )}
      <section className="flex flex-col gap-75 card">
        <h2 className="title-2 text-text-primary">Cuenta local</h2>
        <div className="body-6 text-text-tertiary">
          <AccountSummary account={account} />
        </div>
      </section>
    </>
  );
}
