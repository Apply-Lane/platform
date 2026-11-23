import 'server-only';
import { serverConfig } from '../config';
import { createApiClient, type ApiClient } from './client';

let client: ApiClient | undefined;

/**
 * Cliente de la API para componentes de servidor. El front habla con el
 * contenedor `backend` por la red interna de Compose; el navegador nunca llama
 * al back directamente. Se crea en el primer pedido y no al importar, para que
 * `next build` no necesite `API_URL`.
 */
export function serverApi(): ApiClient {
  client ??= createApiClient(serverConfig().apiUrl, (request) => fetch(request, { cache: 'no-store' }));
  return client;
}
