import { FIELD_PROBLEMS, type FieldProblemDto } from '../problem/index.js';
import { emailHref, isPhone, linkHref } from './contact-format.js';
import type { CvContentDto } from './cv-content.dto.js';

/** Problemas de formato que no bloquean el guardado (ADR-0005, decisión 5). Se calculan, no se guardan. */
export function cvWarnings({ contact }: CvContentDto): FieldProblemDto[] {
  return [
    ...check('content.contact.email', contact.email, emailHref),
    ...check('content.contact.phone', contact.phone, isPhone),
    ...contact.links.flatMap(({ url }, index) => check(`content.contact.links.${index}.url`, url, linkHref)),
  ];
}

function check(field: string, value: string | undefined, valid: (value: string) => unknown): FieldProblemDto[] {
  if (!value?.trim() || valid(value)) return [];
  return [{ field, code: 'invalid', detail: FIELD_PROBLEMS.invalid }];
}
