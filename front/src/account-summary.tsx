import type { Account } from './api/client';
import { LocalDate } from './ui/local-date';

export function AccountSummary({ account }: { account: Account }) {
  return (
    <p>
      Cuenta local creada el <LocalDate value={account.createdAt} />.
    </p>
  );
}
