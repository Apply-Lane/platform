import 'server-only';
import { read, serverApi, toResult } from '@/api/server';

/** Los de una oferta, del último al primero. */
export const loadAnalyses = (jobPostingId: string) =>
  toResult(serverApi().GET('/api/job-postings/{jobPostingId}/analyses', { params: { path: { jobPostingId } } }));

/** El último de cada oferta que tiene alguno. */
export const loadLatestAnalyses = () => toResult(serverApi().GET('/api/analyses/latest'));

export const loadAnalysis = (jobPostingId: string, id: string) =>
  read(serverApi().GET('/api/job-postings/{jobPostingId}/analyses/{id}', { params: { path: { jobPostingId, id } } }));
