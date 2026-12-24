import type { JobPosting, JobPostingChange, Language } from '@/api/client';
import { changeOf } from '@/forms/change-of';
import { field } from '@/forms/form-data';

const FIELDS = ['company', 'role', 'location', 'publishedOn', 'language'] as const;

/** Los datos de una oferta como los tiene el formulario: lo que falta es un texto vacío. */
export type JobPostingValues = Record<(typeof FIELDS)[number], string>;

const pick = (value: (name: (typeof FIELDS)[number]) => string) =>
  Object.fromEntries(FIELDS.map((name) => [name, value(name)])) as JobPostingValues;

export const valuesOf = (jobPosting: JobPosting) => pick((name) => jobPosting[name] ?? '');
export const readValues = (form: FormData) => pick((name) => field(form, name));

export const changedFields = (from: JobPostingValues, to: JobPostingValues) =>
  Object.keys(changeOf(from, to)) as (typeof FIELDS)[number][];

/** Lo que cambió, como lo recibe la API. */
export function jobPostingChange(from: JobPostingValues, to: JobPostingValues): JobPostingChange {
  const { location, publishedOn, language, ...change } = changeOf(from, to);
  return {
    ...change,
    ...(location !== undefined && { location: location || null }),
    ...(publishedOn !== undefined && { publishedOn: publishedOn || null }),
    ...(language !== undefined && { language: language as Language }),
  };
}
