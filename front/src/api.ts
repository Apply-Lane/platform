import 'server-only';
import { createApiClient } from '@apply-lane/contracts';
import type { AccountResult } from './account-summary';

/**
 * Cliente de la API para componentes de servidor. La web habla con `api` por la
 * red interna de Compose; el navegador nunca llama a la API directamente.
 */
const api = createApiClient(process.env.API_URL ?? 'http://localhost:3001', {
  fetch: (request) => fetch(request, { cache: 'no-store' }),
});

export async function loadLocalAccount(): Promise<AccountResult> {
  try {
    return { ok: true, account: await api.account.getLocal() };
  } catch (error) {
    console.error('No se pudo leer la cuenta local', error);
    return { ok: false };
  }
}
