import type { Account } from './api/client';

const dateFormat = new Intl.DateTimeFormat('es', { dateStyle: 'long', timeZone: 'UTC' });

export function AccountSummary({ account }: { account: Account }) {
  return <p>Cuenta local creada el {dateFormat.format(new Date(account.createdAt))}.</p>;
}
