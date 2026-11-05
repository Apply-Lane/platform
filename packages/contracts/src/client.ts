import { createORPCClient } from '@orpc/client';
import type { ContractRouterClient } from '@orpc/contract';
import type { JsonifiedClient } from '@orpc/openapi-client';
import { OpenAPILink } from '@orpc/openapi-client/fetch';
import { contract, type Contract } from './contract.js';

export type ApiClient = JsonifiedClient<ContractRouterClient<Contract>>;

export interface ApiClientOptions {
  /** Reemplaza `fetch` (tests, o para pasar opciones de cache de Next). */
  fetch?: (request: Request) => Promise<Response>;
}

/** Cliente tipado de la API a partir del contrato. Lanza si la API responde con error. */
export function createApiClient(baseUrl: string, options: ApiClientOptions = {}): ApiClient {
  const { fetch } = options;
  const link = new OpenAPILink(contract, {
    url: baseUrl,
    ...(fetch ? { fetch: (request: Request) => fetch(request) } : {}),
  });
  return createORPCClient(link);
}
