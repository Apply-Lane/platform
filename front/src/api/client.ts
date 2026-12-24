import 'server-only';
import createClient from 'openapi-fetch';
import { ApiError } from './problem';
import type { components, paths } from './schema';

/** Tipos generados desde `back/openapi.json` (`npm run api:types`): no se escriben a mano. */
export type Account = components['schemas']['AccountDto'];
export type BaseCv = components['schemas']['BaseCvDto'];
export type BaseCvSummary = components['schemas']['BaseCvSummaryDto'];
export type CvContent = components['schemas']['CvContentDto'];
export type JobPosting = components['schemas']['JobPostingDto'];
export type JobPostingSummary = components['schemas']['JobPostingSummaryDto'];
export type Language = components['schemas']['Language'];
export type SavedCvContent = components['schemas']['SavedCvContentDto'];
export type ApiClient = ReturnType<typeof createApiClient>;

export function createApiClient(baseUrl: string, fetch?: (request: Request) => Promise<Response>) {
  return createClient<paths>({ baseUrl, ...(fetch && { fetch }) });
}

export async function loadLocalAccount(client: ApiClient): Promise<Account> {
  const { data, error, response } = await client.GET('/api/account');
  if (!data) throw new ApiError(response.status, error);
  return data;
}
