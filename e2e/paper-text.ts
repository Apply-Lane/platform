import { readFileSync } from 'node:fs';

export type Language = 'es' | 'en';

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
}

/** Los CVs de ejemplo del esquema (ADR-0005). */
export const readCv = (name: 'cv-es' | 'cv-en'): Cv =>
  JSON.parse(readFileSync(new URL(`../back/test/fixtures/cv/${name}.json`, import.meta.url), 'utf8'));

/** En el orden del papel. Una sección nueva suma la suya acá: cada línea es un renglón o un párrafo, como se lee. */
const SECTIONS: { title: Record<Language, string>; lines: (cv: Cv) => string[] }[] = [
  { title: { es: 'Resumen', en: 'Summary' }, lines: ({ summary }) => (summary ? [summary.text] : []) },
];

/** Todo lo que tiene que decir el PDF de un CV y nada más, en orden de lectura. */
export function paperText(cv: Cv, language: Language): string {
  const { fullName, headline, email, phone, location, links } = cv.contact;
  const details = [email, phone, location, ...links.map(({ url }) => url.replace('https://', ''))];
  const sections = SECTIONS.flatMap(({ title, lines }) => {
    const text = lines(cv);
    return text.length > 0 ? [title[language], ...text] : [];
  });
  return [fullName, headline, details.filter(Boolean).join(' · '), ...sections].filter(Boolean).join('\n');
}
