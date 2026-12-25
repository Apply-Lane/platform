import 'server-only';
import createClient from 'openapi-fetch';
import type { components, paths } from './schema';

/** Tipos generados desde `back/openapi.json` (`npm run api:types`): no se escriben a mano. */
export type Account = components['schemas']['AccountDto'];
export type Analysis = components['schemas']['AnalysisDto'];
export type AnalysisSummary = components['schemas']['AnalysisSummaryDto'];
export type CvLocation = Pick<Finding, 'field' | 'elementId' | 'name'>;
export type Finding = components['schemas']['FindingDto'];
export type FindingCode = components['schemas']['FindingCode'];
export type ParsingCheck = components['schemas']['ParsingCheck'];
export type BaseCv = components['schemas']['BaseCvDto'];
export type BaseCvSummary = components['schemas']['BaseCvSummaryDto'];
export type BaseCvChange = components['schemas']['UpdateBaseCvDto'];
export type CvContent = components['schemas']['CvContentDto'];
export type JobPosting = components['schemas']['JobPostingDto'];
export type JobPostingChange = components['schemas']['UpdateJobPostingDto'];
export type JobPostingExtraction = components['schemas']['JobPostingExtractionDto'];
export type JobPostingSummary = components['schemas']['JobPostingSummaryDto'];
export type Language = components['schemas']['Language'];
export type LlmProvider = components['schemas']['LlmProvider'];
export type LlmSettings = components['schemas']['LlmSettingsDto'];
export type LlmStatus = components['schemas']['LlmStatusDto'];
export type LlmCheck = components['schemas']['LlmCheckDto'];
export type SavedLlmSettings = components['schemas']['SavedLlmSettingsDto'];
export type ChatGptStatus = components['schemas']['ChatGptStatusDto'];
export type ChatGptLoginOutcome = components['schemas']['ChatGptLoginOutcome'];
export type ChatGptDisconnected = components['schemas']['ChatGptDisconnectedDto'];
export type SavedCvContent = components['schemas']['SavedCvContentDto'];
export type CvExport = components['schemas']['CvExportDto'];
export type ApiClient = ReturnType<typeof createApiClient>;

export function createApiClient(baseUrl: string, fetch?: (request: Request) => Promise<Response>) {
  return createClient<paths>({ baseUrl, ...(fetch && { fetch }) });
}
