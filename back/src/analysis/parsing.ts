import { emailHref, isPhone, type CvContentDto } from '../cv/index.js';
import {
  CONTENT_CHECKS,
  TEMPLATE_CHECKS,
  type FindingCode,
  type FindingDto,
  type ParsingDto,
} from './analysis-result.dto.js';
import { finding } from './cv-location.js';
import { hasMonth, isInverted, isPlausible, visibleJobs } from './jobs.js';
import { isReferencesTitle, offersReferences, sectionTitleProblem } from './section-titles.js';

/** Un hallazgo antes de ubicarlo en el CV: código, ruta y fragmento. */
type Problem = [code: FindingCode, path: string, excerpt?: string];

export function checkParsing(content: CvContentDto, today: string): ParsingDto {
  const problems: Record<(typeof CONTENT_CHECKS)[number], Problem[] | null> = {
    contact: contactProblems(content),
    section_titles: sectionTitleProblems(content),
    jobs: jobProblems(content, today),
    plain_text: textProblems(content),
    no_references: referencesProblems(content),
  };
  const evaluated = CONTENT_CHECKS.flatMap((check) => {
    const found = problems[check];
    if (!found) return [];
    const findings: FindingDto[] = found.map(([code, path, excerpt]) => finding(content, code, path, excerpt));
    return [{ check, status: findings.length > 0 ? ('failed' as const) : ('passed' as const), findings }];
  });
  const guaranteed = TEMPLATE_CHECKS.map((check) => ({ check, status: 'guaranteed' as const, findings: [] }));
  return { checks: [...evaluated, ...guaranteed] };
}

const EMAIL = /[^\s@<>()]+@[^\s@<>()]+\.\p{L}{2,}/u;

function contactProblems({ contact }: CvContentDto): Problem[] {
  const { email, phone, headline, location, links } = contact;
  return [
    ...contactValue(email, 'email', (value) => emailHref(value) !== null),
    ...contactValue(phone, 'phone', isPhone),
    ...Object.entries({ headline, location }).flatMap(([field, text]): Problem[] =>
      EMAIL.test(text ?? '') ? [['email_repeated', `contact.${field}`]] : [],
    ),
    ...links.flatMap(({ url }, index): Problem[] => {
      const path = `contact.links.${index}.url`;
      if (emailHref(url.replace(/^\s*mailto:/i, ''))) return [['email_repeated', path]];
      return isPhone(url.replace(/^\s*tel:/i, '')) ? [['phone_repeated', path]] : [];
    }),
  ];
}

function contactValue(
  value: string | undefined,
  field: 'email' | 'phone',
  isValid: (value: string) => boolean,
): Problem[] {
  if (!value?.trim()) return [[`${field}_missing`, `contact.${field}`]];
  return isValid(value) ? [] : [[`${field}_invalid`, `contact.${field}`]];
}

/** Las secciones fijas llevan el título del template, que es estándar: se miran las que titula el usuario. */
function sectionTitleProblems({ customSections }: CvContentDto): Problem[] {
  return customSections.flatMap(({ title, items }, index): Problem[] => {
    if (!hasText(items) || isReferencesTitle(title)) return [];
    const problem = sectionTitleProblem(title);
    return problem ? [[`section_title_${problem}`, `customSections.${index}.title`]] : [];
  });
}

/** `null` si no hay puestos: no hay nada que revisar, y no tenerlos no es un problema. */
function jobProblems(content: CvContentDto, today: string): Problem[] | null {
  const jobs = visibleJobs(content);
  if (jobs.length === 0) return null;
  return jobs.flatMap(({ job: { role, company, dates }, path }): Problem[] => [
    ...(role.trim() ? [] : ([['role_missing', `${path}.role`]] as Problem[])),
    ...(company.trim() ? [] : ([['company_missing', `${path}.company`]] as Problem[])),
    ...dateProblems(dates, `${path}.dates`, today),
  ]);
}

function dateProblems(
  { start, end, current }: CvContentDto['experience'][number]['dates'],
  path: string,
  today: string,
): Problem[] {
  const problems = [
    ...dateProblem(start, 'start', path, today),
    ...(current ? [] : dateProblem(end, 'end', path, today)),
  ];
  const isComparable = !problems.some(([code]) => code === 'date_invalid');
  if (isComparable && !current && start && end && isInverted(start, end)) return [['dates_inverted', path]];
  return problems;
}

function dateProblem(date: string | null, bound: 'start' | 'end', path: string, today: string): Problem[] {
  if (!date) return [[`${bound}_missing`, `${path}.${bound}`]];
  if (!isPlausible(date, today)) return [['date_invalid', `${path}.${bound}`]];
  return hasMonth(date) ? [] : [['month_missing', `${path}.${bound}`]];
}

/** Emojis, banderas, dibujos hechos con caracteres, letras de fantasía y lo que quedó sin poder leerse. */
const ODD_CHARACTERS =
  /(?![©®™ℹ↔-↪])[\p{Extended_Pictographic}\p{Co}\u{FFFD}\u{2500}-\u{27BF}\u{1F1E6}-\u{1F1FF}\u{1D400}-\u{1D7FF}]/gu;
/** Cuatro o más letras sueltas, separadas por espacios. */
const SPACED_LETTERS = /(?<![\p{L}\p{N}])\p{L}(?: \p{L}){3,}(?![\p{L}\p{N}])/u;
const EXCERPT_CHARACTERS = 5;

function textProblems(content: CvContentDto): Problem[] {
  return texts(content, '').flatMap(([path, text]): Problem[] => {
    const odd = [...new Set(text.match(ODD_CHARACTERS))].slice(0, EXCERPT_CHARACTERS).join(' ');
    const spaced = text.match(SPACED_LETTERS)?.[0];
    return [
      ...(odd ? ([['odd_characters', path, odd]] as Problem[]) : []),
      ...(spaced ? ([['spaced_letters', path, spaced]] as Problem[]) : []),
    ];
  });
}

function referencesProblems(content: CvContentDto): Problem[] {
  const sections = content.customSections.flatMap(({ title, items }, index): Problem[] =>
    hasText(items) && isReferencesTitle(title) ? [['references', `customSections.${index}.title`]] : [],
  );
  const lines = texts(content, '')
    .filter(([path, text]) => !/^customSections\.\d+\.title$/.test(path) && offersReferences(text))
    .map(([path]): Problem => ['references', path]);
  return [...sections, ...lines];
}

/** Una sección sin nada cargado no sale en el CV. */
function hasText(items: unknown): boolean {
  return texts(items, '').some(([, text]) => text.trim());
}

/** Todo texto del CV con su ruta. */
function texts(node: unknown, path: string): [path: string, text: string][] {
  if (typeof node === 'string') return [[path, node]];
  if (!node || typeof node !== 'object') return [];
  return Object.entries(node)
    .filter(([key]) => key !== 'id')
    .flatMap(([key, value]) => texts(value, path ? `${path}.${key}` : key));
}
