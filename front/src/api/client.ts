import 'server-only';
import createClient from 'openapi-fetch';
import type { components, paths } from './schema';

/** Tipos generados desde `back/openapi.json` (`npm run api:types`): no se escriben a mano. */
export type Account = components['schemas']['AccountDto'];
export type BaseCv = components['schemas']['BaseCvDto'];
export type BaseCvSummary = components['schemas']['BaseCvSummaryDto'];
export type BaseCvChange = components['schemas']['UpdateBaseCvDto'];
export type CvContent = components['schemas']['CvContentDto'];
export type JobPosting = components['schemas']['JobPostingDto'];
export type JobPostingExtraction = components['schemas']['JobPostingExtractionDto'];
export type JobPostingSummary = components['schemas']['JobPostingSummaryDto'];
export type Language = components['schemas']['Language'];
export type LlmProvider = components['schemas']['LlmProvider'];
export type LlmSettings = components['schemas']['LlmSettingsDto'];
export type LlmStatus = components['schemas']['LlmStatusDto'];
export type LlmCheck = components['schemas']['LlmCheckDto'];
export type LlmModel = components['schemas']['LlmModelDto'];
export type SavedCvContent = components['schemas']['SavedCvContentDto'];
export type CvExport = components['schemas']['CvExportDto'];
export type ApiClient = ReturnType<typeof createApiClient>;

export function createApiClient(baseUrl: string, fetch?: (request: Request) => Promise<Response>) {
  return createClient<paths>({ baseUrl, ...(fetch && { fetch }) });
}
