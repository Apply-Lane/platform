import 'server-only';
import { read, serverApi, toResult } from '@/api/server';

export const loadJobPostings = () => toResult(serverApi().GET('/api/job-postings'));

export const loadJobPosting = (id: string) =>
  read(serverApi().GET('/api/job-postings/{id}', { params: { path: { id } } }));
