import type { Account } from '@apply-lane/contracts';

export type AccountResult = { ok: true; account: Account } | { ok: false };

const dateFormat = new Intl.DateTimeFormat('es', { dateStyle: 'long', timeZone: 'UTC' });

export function AccountSummary({ result }: { result: AccountResult }) {
  if (!result.ok) {
    return <p role="alert">No se pudo leer la cuenta. Revisá que la API esté corriendo.</p>;
  }
  return <p>Cuenta local creada el {dateFormat.format(new Date(result.account.createdAt))}.</p>;
}
