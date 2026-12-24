import { FIELD_PROBLEMS, type FieldProblemDto } from '../problem/index.js';
import { emailHref, isPhone, linkHref } from './contact-format.js';
import type { CvContentDto, CvDateRangeDto } from './cv-content.dto.js';

/** Lo que conviene corregir y no bloquea el guardado (ADR-0005, decisión 5). Se calcula, no se guarda. */
export function cvWarnings({ contact, experience }: CvContentDto): FieldProblemDto[] {
  return [
    ...format('content.contact.email', contact.email, emailHref),
    ...format('content.contact.phone', contact.phone, isPhone),
    ...contact.links.flatMap(({ url }, index) => format(`content.contact.links.${index}.url`, url, linkHref)),
    ...experience.flatMap(({ role, company, dates }, index) => [
      ...required(`content.experience.${index}.role`, role),
      ...required(`content.experience.${index}.company`, company),
      ...required(`content.experience.${index}.dates.start`, dates.start),
      ...order(`content.experience.${index}.dates.end`, dates),
    ]),
  ];
}

function format(field: string, value: string | undefined, valid: (value: string) => unknown): FieldProblemDto[] {
  return !value?.trim() || valid(value) ? [] : [problem(field, 'invalid')];
}

function required(field: string, value: string | null): FieldProblemDto[] {
  return value?.trim() ? [] : [problem(field, 'required')];
}

/** Si una de las dos no tiene mes, se comparan los años. */
function order(field: string, { start, end, current }: CvDateRangeDto): FieldProblemDto[] {
  if (!start || !end || current) return [];
  const precision = Math.min(start.length, end.length);
  return end.slice(0, precision) < start.slice(0, precision) ? [problem(field, 'invalid')] : [];
}

function problem(field: string, code: 'invalid' | 'required'): FieldProblemDto {
  return { field, code, detail: FIELD_PROBLEMS[code] };
}
