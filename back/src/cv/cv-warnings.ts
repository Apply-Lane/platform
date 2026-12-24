import { FIELD_PROBLEMS, type FieldProblemDto } from '../problem/index.js';
import { emailHref, isPhone, linkHref } from './contact-format.js';
import type { CvContentDto, CvDateRangeDto } from './cv-content.dto.js';

/**
 * Lo que conviene corregir, no bloquea el guardado y se decide mirando un solo elemento (ADR-0005, actualización del
 * 2026-12-24, a confirmar). Se calcula, no se guarda.
 */
export function cvWarnings({ contact, experience }: CvContentDto): FieldProblemDto[] {
  return [
    ...format('content.contact.email', contact.email, emailHref),
    ...format('content.contact.phone', contact.phone, isPhone),
    ...contact.links.flatMap(({ url }, index) => format(`content.contact.links.${index}.url`, url, linkHref)),
    ...experience.flatMap(({ role, company, dates }, index) => [
      ...required(`content.experience.${index}.role`, role),
      ...required(`content.experience.${index}.company`, company),
      ...required(`content.experience.${index}.dates.start`, dates.start),
      ...dateRange(`content.experience.${index}.dates`, dates),
    ]),
  ];
}

function format(field: string, value: string | undefined, valid: (value: string) => unknown): FieldProblemDto[] {
  return !value?.trim() || valid(value) ? [] : [problem(field, 'invalid')];
}

function required(field: string, value: string | null): FieldProblemDto[] {
  return value?.trim() ? [] : [problem(field, 'required')];
}

/** Un año imposible se avisa en su fecha; un fin anterior al inicio, en el rango. */
function dateRange(field: string, { start, end, current }: CvDateRangeDto): FieldProblemDto[] {
  const years = [...year(`${field}.start`, start), ...year(`${field}.end`, end)];
  return years.length === 0 && !current && start && end && isBefore(end, start) ? [problem(field, 'invalid')] : years;
}

/** Hasta diez años en el futuro: una fecha del CV puede ser la prevista. */
function year(field: string, date: string | null): FieldProblemDto[] {
  if (!date) return [];
  const value = Number(date.slice(0, 4));
  return value >= 1900 && value <= new Date().getFullYear() + 10 ? [] : [problem(field, 'invalid')];
}

/** Si una de las dos no tiene mes, se comparan los años. */
function isBefore(date: string, other: string): boolean {
  const precision = Math.min(date.length, other.length);
  return date.slice(0, precision) < other.slice(0, precision);
}

function problem(field: string, code: 'invalid' | 'required'): FieldProblemDto {
  return { field, code, detail: FIELD_PROBLEMS[code] };
}
