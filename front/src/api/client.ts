import createClient from 'openapi-fetch';
import type { components, paths } from './schema';

/**
 * Tipos y cliente de la API, generados desde `back/openapi.json`
 * (`npm run api:types`). No se escriben a mano: si el back cambia un DTO, se
 * regenera `schema.d.ts` y el chequeo de tipos marca lo que hay que adaptar.
 */
export type Account = components['schemas']['AccountDto'];
export type ApiClient = ReturnType<typeof createApiClient>;

export type AccountResult = { ok: true; account: Account } | { ok: false };

export function createApiClient(baseUrl: string, fetch?: (request: Request) => Promise<Response>) {
  return createClient<paths>({ baseUrl, ...(fetch && { fetch }) });
}

/** La cuenta local, o `{ ok: false }` si el back respondió con error o no respondió. */
export async function loadLocalAccount(client: ApiClient): Promise<AccountResult> {
  try {
    const { data } = await client.GET('/api/account');
    return data ? { ok: true, account: data } : { ok: false };
  } catch (error) {
    console.error('No se pudo leer la cuenta local', error);
    return { ok: false };
  }
}
