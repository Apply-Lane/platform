import 'server-only';
import { createApiClient } from './client';

/**
 * Cliente de la API para componentes de servidor. El front habla con el
 * contenedor `backend` por la red interna de Compose; el navegador nunca llama
 * al back directamente.
 */
export const api = createApiClient(process.env.API_URL ?? 'http://localhost:3001', (request) =>
  fetch(request, { cache: 'no-store' }),
);
