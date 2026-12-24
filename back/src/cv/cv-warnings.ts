import { FIELD_PROBLEMS, type FieldProblemDto } from '../problem/index.js';
import { emailHref, isPhone, linkHref } from './contact-format.js';
import type { CvContentDto, CvDateRangeDto } from './cv-content.dto.js';

/**
 * Lo que conviene corregir, no bloquea el guardado y se decide mirando un solo elemento (ADR-0005, actualización del
 * 2026-12-24, a confirmar). Se calcula, no se guarda.
 */
export function cvWarnings(content: CvContentDto): FieldProblemDto[] {
  const { contact, experience, education, projects, languages, certifications, customSections } = content;
  return [
    ...format('content.contact.email', contact.email, emailHref),
    ...format('content.contact.phone', contact.phone, isPhone),
    ...each('contact.links', contact.links, (path, { url }) => format(`${path}.url`, url, linkHref)),
    ...each('experience', experience, (path, { role, company, dates }) => [
      ...required(`${path}.role`, role),
      ...required(`${path}.company`, company),
      ...required(`${path}.dates.start`, dates.start),
      ...dateRange(`${path}.dates`, dates),
    ]),
    // Sin fecha obligatoria: en educación es común poner solo el año en que se recibió, o nada.
    ...each('education', education, (path, { degree, institution, dates }) => [
      ...required(`${path}.degree`, degree),
      ...required(`${path}.institution`, institution),
      ...dateRange(`${path}.dates`, dates),
    ]),
    ...each('projects', projects, (path, { name, url, dates }) => [
      ...required(`${path}.name`, name),
      ...format(`${path}.url`, url, linkHref),
      ...(dates ? dateRange(`${path}.dates`, dates) : []),
    ]),
    ...each('languages', languages, (path, { language, level }) => [
      ...required(`${path}.language`, language),
      ...required(`${path}.level`, level),
    ]),
    ...each('certifications', certifications, (path, { name, date, url }) => [
      ...required(`${path}.name`, name),
      ...year(`${path}.date`, date),
      ...format(`${path}.url`, url, linkHref),
    ]),
    ...each('customSections', customSections, (path, { title, items }, index) => [
      ...required(`${path}.title`, title),
      ...each(`customSections.${index}.items`, items, (path, { title, dates }) => [
        ...required(`${path}.title`, title),
        ...(dates ? dateRange(`${path}.dates`, dates) : []),
      ]),
    ]),
  ];
}

function each<Item>(
  section: string,
  items: Item[],
  problems: (path: string, item: Item, index: number) => FieldProblemDto[],
) {
  return items.flatMap((item, index) => problems(`content.${section}.${index}`, item, index));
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
function year(field: string, date: string | null | undefined): FieldProblemDto[] {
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
