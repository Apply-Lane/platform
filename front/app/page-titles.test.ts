import { notFound } from 'next/navigation';
import { beforeEach, expect, it, vi } from 'vitest';
import { generateMetadata as baseCvMetadata } from './base-cvs/[id]/page';
import { generateMetadata as analysisMetadata } from './job-postings/[id]/analyses/[analysisId]/page';
import { generateMetadata as jobPostingMetadata } from './job-postings/[id]/page';

const { loadBaseCv, loadJobPosting } = vi.hoisted(() => ({ loadBaseCv: vi.fn(), loadJobPosting: vi.fn() }));
vi.mock('@/base-cv/load', () => ({ loadBaseCv, loadBaseCvs: vi.fn() }));
vi.mock('@/job-posting/load', () => ({ loadJobPosting }));

const params = Promise.resolve({ id: 'a1', analysisId: 'b1' });

beforeEach(() => {
  loadBaseCv.mockResolvedValue({ name: 'Backend' });
  loadJobPosting.mockResolvedValue({ role: 'Backend junior', company: 'Nubix Pagos' });
});

it('el título de la pestaña dice qué CV, qué oferta o qué análisis está abierto', async () => {
  expect(await baseCvMetadata({ params })).toEqual({ title: 'Backend · CV base · Apply Lane' });
  expect(await jobPostingMetadata({ params })).toEqual({ title: 'Backend junior, Nubix Pagos · Oferta · Apply Lane' });
  expect(await analysisMetadata({ params })).toEqual({
    title: 'Backend junior, Nubix Pagos · Análisis · Apply Lane',
  });
});

it('si el back no responde, el título dice al menos la sección', async () => {
  for (const load of [loadBaseCv, loadJobPosting]) load.mockRejectedValue(new TypeError('fetch failed'));

  expect(await baseCvMetadata({ params })).toEqual({ title: 'CV base · Apply Lane' });
  expect(await jobPostingMetadata({ params })).toEqual({ title: 'Oferta · Apply Lane' });
  expect(await analysisMetadata({ params })).toEqual({ title: 'Análisis · Apply Lane' });
});

it('lo que no existe sigue llevando a la página de «no encontrado»', async () => {
  for (const load of [loadBaseCv, loadJobPosting]) load.mockImplementation(async () => notFound());

  for (const metadata of [baseCvMetadata, jobPostingMetadata, analysisMetadata]) {
    await expect(metadata({ params })).rejects.toThrow('NEXT_HTTP_ERROR_FALLBACK;404');
  }
});
