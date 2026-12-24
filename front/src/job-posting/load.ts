import { cache } from 'react';
import 'server-only';
import { read, serverApi, toResult } from '@/api/server';

export const loadJobPostings = () => toResult(serverApi().GET('/api/job-postings'));

/** Una sola vez por render: la usan la página y su título. */
export const loadJobPosting = cache((id: string) =>
  read(serverApi().GET('/api/job-postings/{id}', { params: { path: { id } } })),
);
