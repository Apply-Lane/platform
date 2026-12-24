import type { JobPosting, JobPostingChange, Language } from '@/api/client';
import { field } from '@/forms/form-data';

const FIELDS = ['company', 'role', 'location', 'publishedOn', 'language'] as const;

/** Los datos de una oferta como los tiene el formulario: lo que falta es un texto vacío. */
export type JobPostingValues = Record<(typeof FIELDS)[number], string>;

const pick = (value: (name: (typeof FIELDS)[number]) => string) =>
  Object.fromEntries(FIELDS.map((name) => [name, value(name)])) as JobPostingValues;

export const valuesOf = (jobPosting: JobPosting) => pick((name) => jobPosting[name] ?? '');
export const readValues = (form: FormData) => pick((name) => field(form, name));

export function changedFields(from: JobPostingValues, to: JobPostingValues) {
  return FIELDS.filter((name) => from[name] !== to[name]);
}

export function changeOf(from: JobPostingValues, to: JobPostingValues): JobPostingChange {
  const { company, role, location, publishedOn, language } = to;
  const all = {
    company,
    role,
    location: location || null,
    publishedOn: publishedOn || null,
    language: language as Language,
  };
  return Object.fromEntries(changedFields(from, to).map((name) => [name, all[name]]));
}
