import 'server-only';
import createClient from 'openapi-fetch';
import { ApiError } from './problem';
import type { components, paths } from './schema';

/**
 * Tipos y cliente de la API, generados desde `back/openapi.json`
 * (`npm run api:types`). No se escriben a mano: si el back cambia un DTO, se
 * regenera `schema.d.ts` y el chequeo de tipos marca lo que hay que adaptar.
 * Solo para el servidor (`server-only`): el código de cliente importa de acá
 * nada más que tipos (`import type`).
 */
export type Account = components['schemas']['AccountDto'];
export type ApiClient = ReturnType<typeof createApiClient>;

export function createApiClient(baseUrl: string, fetch?: (request: Request) => Promise<Response>) {
  return createClient<paths>({ baseUrl, ...(fetch && { fetch }) });
}

/**
 * La cuenta local. Si el back responde con error, falla con un `ApiError`; si
 * no responde, con lo que tire `fetch`. En una página, eso termina en la
 * página de error de la app (`app/error.tsx`).
 */
export async function loadLocalAccount(client: ApiClient): Promise<Account> {
  const { data, error, response } = await client.GET('/api/account');
  if (!data) throw new ApiError(response.status, error);
  return data;
}
