import { readFileSync } from 'node:fs';

export type Language = 'es' | 'en';

interface Dates {
  start: string | null;
  end: string | null;
  current: boolean;
}

interface Bullets {
  bullets: { text: string }[];
}

export interface Cv {
  contact: {
    fullName: string;
    headline?: string;
    email?: string;
    phone?: string;
    location?: string;
    links: { url: string }[];
  };
  summary: { text: string } | null;
  experience: ({ role: string; company: string; location?: string; dates: Dates } & Bullets)[];
  education: ({ degree: string; institution: string; area?: string; dates: Dates } & Bullets)[];
  projects: ({ name: string; url?: string; dates?: Dates; technologies: string[] } & Bullets)[];
  skills: { name: string; skills: { name: string }[] }[];
  languages: { language: string; level: string }[];
  certifications: { name: string; issuer?: string; date?: string | null; url?: string }[];
  customSections: { title: string; items: ({ title: string; subtitle?: string; dates?: Dates } & Bullets)[] }[];
}

/** Los CVs de ejemplo del esquema (ADR-0005). */
export const readCv = (name: 'cv-es' | 'cv-en'): Cv =>
  JSON.parse(readFileSync(new URL(`../back/test/fixtures/cv/${name}.json`, import.meta.url), 'utf8'));

/** El de `npm run seed` con todas las secciones y dos páginas. */
export async function readTwoPageCv(): Promise<Cv> {
  // Con la ruta en una variable, `tsc` no sigue hasta el back, que acá no tiene sus dependencias instaladas.
  const path = '../back/src/sample-data/base-cvs.ts';
  const { BASE_CVS } = (await import(path)) as { BASE_CVS: Record<string, { content: Cv }> };
  return BASE_CVS['backend-es']!.content;
}

const MONTHS = {
  es: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};

function month(date: string | null | undefined, language: Language) {
  const [year, number] = (date ?? '').split('-');
  return number ? `${MONTHS[language][Number(number) - 1]} ${year}` : year;
}

function period(dates: Dates | undefined, language: Language) {
  if (!dates) return '';
  const start = month(dates.start, language);
  const end = dates.current ? { es: 'Actualidad', en: 'Present' }[language] : month(dates.end, language);
  return start === end ? start : joined(' – ', start, end);
}

const joined = (separator: string, ...parts: (string | undefined)[]) => parts.filter(Boolean).join(separator);
const visible = (url = '') => url.replace('https://', '');
const items = ({ bullets }: Bullets) => bullets.map(({ text }) => text);

/** Todo el texto de cada puesto. */
export const jobs = (cv: Cv, language: Language) =>
  cv.experience.map((job) =>
    joined(
      '\n',
      joined(' | ', joined(' · ', job.role, job.company), period(job.dates, language)),
      job.location,
      ...items(job),
    ),
  );

type Lines = (string | undefined)[];

/** Las fijas, en el orden del papel. Una nueva suma la suya acá: cada línea es un renglón o un párrafo, como se lee. */
const SECTIONS: { title: Record<Language, string>; lines: (cv: Cv, language: Language) => Lines }[] = [
  { title: { es: 'Resumen', en: 'Summary' }, lines: ({ summary }) => [summary?.text] },
  { title: { es: 'Experiencia laboral', en: 'Work Experience' }, lines: (cv, language) => jobs(cv, language) },
  {
    title: { es: 'Educación', en: 'Education' },
    lines: ({ education }, language) =>
      education.flatMap((study) => [
        joined(' | ', joined(' · ', study.degree, study.institution), period(study.dates, language)),
        study.area,
        ...items(study),
      ]),
  },
  {
    title: { es: 'Proyectos', en: 'Projects' },
    lines: ({ projects }, language) =>
      projects.flatMap((project) => [
        joined(' | ', project.name, period(project.dates, language)),
        joined(
          ': ',
          project.technologies.length > 0 ? { es: 'Tecnologías', en: 'Technologies' }[language] : '',
          project.technologies.join(', '),
        ),
        visible(project.url),
        ...items(project),
      ]),
  },
  {
    title: { es: 'Habilidades', en: 'Skills' },
    lines: ({ skills }) =>
      skills.map((group) => joined(': ', group.name, group.skills.map(({ name }) => name).join(', '))),
  },
  {
    title: { es: 'Idiomas', en: 'Languages' },
    lines: ({ languages }) => [joined(' · ', ...languages.map(({ language, level }) => `${language}: ${level}`))],
  },
  {
    title: { es: 'Certificaciones', en: 'Certifications' },
    lines: ({ certifications }, language) =>
      certifications.flatMap(({ name, issuer, date, url }) => [
        joined(' | ', joined(' · ', name, issuer), month(date, language)),
        visible(url),
      ]),
  },
];

/** Las que sumó el usuario van al final, con el título que les puso. */
const customSections = (cv: Cv, language: Language) =>
  cv.customSections.map(({ title, items: entries }) => ({
    title,
    lines: entries.flatMap((entry) => [
      joined(' | ', joined(' · ', entry.title, entry.subtitle), period(entry.dates, language)),
      ...items(entry),
    ]),
  }));

/** Todo lo que tiene que decir el PDF de un CV y nada más, en orden de lectura. */
export function paperText(cv: Cv, language: Language): string {
  const { fullName, headline, email, phone, location, links } = cv.contact;
  const fixed = SECTIONS.map(({ title, lines }) => ({ title: title[language], lines: lines(cv, language) }));
  const sections = [...fixed, ...customSections(cv, language)].flatMap(({ title, lines }) => {
    const text = lines.filter(Boolean);
    return text.length > 0 ? [title, ...text] : [];
  });
  const details = joined(' · ', email, phone, location, ...links.map(({ url }) => visible(url)));
  return joined('\n', fullName, headline, details, ...sections);
}
