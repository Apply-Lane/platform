import { emailHref, isBefore, isPhone, type CvContentDto } from '../cv/index.js';
import {
  CONTENT_CHECKS,
  TEMPLATE_CHECKS,
  type FindingCode,
  type FindingDto,
  type ParsingDto,
} from './analysis-result.dto.js';
import { finding } from './cv-location.js';
import { hasMonth, isNotStarted, isPlausible, visibleJobs, type JobDates } from './jobs.js';
import { mentionsPhone } from './phone-mentions.js';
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

const hasEmail = (text: string) => EMAIL.test(text);
function contactProblems({ contact }: CvContentDto): Problem[] {
  const { fullName, email, phone, headline, location, links } = contact;
  const others: [string, string | undefined][] = [
    ['fullName', fullName],
    ['headline', headline],
    ['location', location],
    ...links.map(({ label }, index): [string, string] => [`links.${index}.label`, label]),
  ];
  return [
    ...contactValue(email, 'email', (value) => emailHref(value) !== null),
    ...(phone && isPhoneList(phone)
      ? ([['phone_repeated', 'contact.phone']] as Problem[])
      : contactValue(phone, 'phone', isPhone)),
    ...others.flatMap(([field, text = '']): Problem[] => [
      ...(hasEmail(text) ? ([['email_repeated', `contact.${field}`]] as Problem[]) : []),
      ...(mentionsPhone(text) ? ([['phone_repeated', `contact.${field}`]] as Problem[]) : []),
    ]),
    ...links.flatMap(({ url }, index): Problem[] => {
      const path = `contact.links.${index}.url`;
      if (emailHref(url.replace(/^\s*mailto:/i, ''))) return [['email_repeated', path]];
      return isPhone(url.replace(/^\s*tel:/i, '')) ? [['phone_repeated', path]] : [];
    }),
  ];
}

/** «351 555-1234 / 351 555-1235». Un guion también va adentro de un teléfono: separa dos si juntos no son uno válido. */
function isPhoneList(value: string): boolean {
  const separators = [/[/,;|·]|\s(?:y|e|o|and|or)\s/, ...(isPhone(value) ? [] : [/\s[–-]\s/])];
  return separators.some((separator) => {
    const phones = value.split(separator);
    return phones.length > 1 && phones.every(isPhone);
  });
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
    if (!hasContent(items) || isReferencesTitle(title)) return [];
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

function dateProblems(dates: JobDates, path: string, today: string): Problem[] {
  const { start, end, current } = dates;
  if (current) {
    const problems = dateProblem(start, 'start', path, today);
    const isWrong = isNotStarted(dates, today) && !problems.some(([code]) => code === 'date_invalid');
    return isWrong ? [...problems, ['current_not_started', `${path}.start`]] : problems;
  }
  const problems = [...dateProblem(start, 'start', path, today), ...dateProblem(end, 'end', path, today)];
  const isComparable = start && end && !problems.some(([code]) => code === 'date_invalid');
  return isComparable && isBefore(end, start) ? [...problems, ['dates_inverted', path]] : problems;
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
  return printedTexts(content).flatMap(([path, text]): Problem[] => {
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
    hasContent(items) && isReferencesTitle(title) ? [['references', `customSections.${index}.title`]] : [],
  );
  const lines = printedTexts(content)
    .filter(([path, text]) => !/^customSections\.\d+\.title$/.test(path) && offersReferences(text))
    .map(([path]): Problem => ['references', path]);
  return [...sections, ...lines];
}

/** Una sección sin nada cargado no sale en el CV. */
function hasContent(items: CvContentDto['customSections'][number]['items']): boolean {
  return items.some((item) => item.dates?.current || texts(item, '').some(([, text]) => text.trim()));
}

/** Sin los de una sección sin título, que no sale en el CV. */
function printedTexts(content: CvContentDto) {
  const hidden = content.customSections.flatMap(({ title }, index) =>
    title.trim() ? [] : [`customSections.${index}.`],
  );
  return texts(content, '').filter(([path]) => !hidden.some((section) => path.startsWith(section)));
}

/** Todo texto del CV con su ruta. */
function texts(node: unknown, path: string): [path: string, text: string][] {
  if (typeof node === 'string') return [[path, node]];
  if (!node || typeof node !== 'object') return [];
  return Object.entries(node)
    .filter(([key]) => key !== 'id')
    .flatMap(([key, value]) => texts(value, path ? `${path}.${key}` : key));
}
