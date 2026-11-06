import { AccountSummary } from '@/account-summary';
import { loadLocalAccount } from '@/api/client';
import { api } from '@/api/server';

// Lee la base en cada pedido: nada se resuelve en el build.
export const dynamic = 'force-dynamic';

export default async function HomePage() {
  return (
    <main>
      <h1>Apply Lane</h1>
      <AccountSummary result={await loadLocalAccount(api)} />
    </main>
  );
}
