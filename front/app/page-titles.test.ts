import { expect, it, vi } from 'vitest';
import { generateMetadata as baseCvMetadata } from './base-cvs/[id]/page';
import { generateMetadata as analysisMetadata } from './job-postings/[id]/analyses/[analysisId]/page';
import { generateMetadata as jobPostingMetadata } from './job-postings/[id]/page';

vi.mock('@/base-cv/load', () => ({ loadBaseCv: async () => ({ name: 'Backend' }), loadBaseCvs: vi.fn() }));
vi.mock('@/job-posting/load', () => ({
  loadJobPosting: async () => ({ role: 'Backend junior', company: 'Nubix Pagos' }),
}));

const params = Promise.resolve({ id: 'a1', analysisId: 'b1' });

it('el título de la pestaña dice qué CV, qué oferta o qué análisis está abierto', async () => {
  expect(await baseCvMetadata({ params })).toEqual({ title: 'Backend · CV base · Apply Lane' });
  expect(await jobPostingMetadata({ params })).toEqual({ title: 'Backend junior, Nubix Pagos · Oferta · Apply Lane' });
  expect(await analysisMetadata({ params })).toEqual({
    title: 'Backend junior, Nubix Pagos · Análisis · Apply Lane',
  });
});
