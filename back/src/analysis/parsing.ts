import { emailHref, hasContent, isBefore, isPhone, isPrinted, printedTexts, type CvContentDto } from '../cv/index.js';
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

/** El usuario de una dirección, como `postgresql://app@` o `mongodb://app:clave@`. */
const URL_USER = String.raw`(?<!:\/\/(?:[^\s@/:]{1,64}:)?)`;
/** Un email en medio de un texto. No lo son `git@github.com:equipo/repo` ni la dirección `medium.com/@ana.dev`. */
const EMAIL = new RegExp(
  String.raw`(?<![\p{L}\p{N}._%+-])${URL_USER}[\p{L}\p{N}._%+-]+@(?:[\p{L}\p{N}-]+\.)+\p{L}{2,}(?![\p{L}\p{N}-]|\.[\p{L}\p{N}]|[:/]\S)`,
  'u',
);
/** El email, el teléfono y los links tienen su propia regla. */
const OWN_RULE = /^contact\.(?:email|phone)$|\.url$/;

function contactProblems(content: CvContentDto): Problem[] {
  const { email, phone, links } = content.contact;
  const others = printedTexts(content).filter(([path]) => !OWN_RULE.test(path));
  return [
    ...contactValue(email, 'email', (value) => emailHref(value) !== null),
    ...(phone && isPhoneList(phone)
      ? ([['phone_repeated', 'contact.phone']] as Problem[])
      : contactValue(phone, 'phone', isPhone)),
    ...others.flatMap(([path, text]): Problem[] => [
      ...(EMAIL.test(text) ? ([['email_repeated', path]] as Problem[]) : []),
      ...(mentionsPhone(text) ? ([['phone_repeated', path]] as Problem[]) : []),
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
    if (!items.some(hasContent) || isReferencesTitle(title)) return [];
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
  const sections = content.customSections.flatMap((section, index): Problem[] =>
    isPrinted('customSections', section) && isReferencesTitle(section.title)
      ? [['references', `customSections.${index}.title`]]
      : [],
  );
  const lines = printedTexts(content)
    .filter(([path, text]) => !/^customSections\.\d+\.title$/.test(path) && offersReferences(text))
    .map(([path]): Problem => ['references', path]);
  return [...sections, ...lines];
}
