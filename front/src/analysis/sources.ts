import type { ParsingCheck } from '@/api/client';

export interface Source {
  name: string;
  url: string;
}

/** Cada una sostiene lo que dice su fila: están en `docs/research/2026-11-01-filtros-ats.md`, abiertas el 2026-12-24. */
const greenhouse = {
  name: 'Greenhouse',
  url: 'https://support.greenhouse.io/hc/en-us/articles/200989175-Unsuccessful-resume-parse',
};
const textkernel = {
  name: 'Textkernel',
  url: 'https://developer.textkernel.com/tx-platform/v10/resume-parser/overview/parser-output',
};
const rchilli = { name: 'RChilli', url: 'https://www.rchilli.com/tips-for-creating-electronics-resumes' };
const roche = { name: 'Roche', url: 'https://careers.roche.com/global/en/resume-parsing-faq' };

export const CHECK_SOURCES: Record<ParsingCheck, Source[]> = {
  contact: [textkernel],
  section_titles: [textkernel, rchilli],
  jobs: [textkernel, rchilli],
  plain_text: [
    { ...greenhouse, name: 'Greenhouse (letras separadas)' },
    {
      name: 'Greenhouse (caracteres)',
      url: 'https://support.greenhouse.io/hc/en-us/articles/200721684-Why-didn-t-the-candidate-s-resume-import-correctly',
    },
  ],
  no_references: [textkernel],
  text_layer: [greenhouse, rchilli],
  file_size: [greenhouse],
  contact_in_body: [greenhouse, rchilli, roche],
  single_column: [
    greenhouse,
    {
      name: 'Textkernel',
      url: 'https://textkernel.com/learn-support/blog/improving-extraction-from-column-resumes',
    },
  ],
  date_format: [rchilli],
  no_graphics: [greenhouse, roche],
};

export const EXPERIENCE_SOURCES: Source[] = [
  {
    name: 'Greenhouse',
    url: 'https://support.greenhouse.io/hc/en-us/articles/41131616864283-Talent-Matching-Data-Processing-FAQ',
  },
];

export const GAP_SOURCES: Source[] = [
  {
    name: 'Harvard Gazette',
    url: 'https://news.harvard.edu/gazette/story/2021/09/new-study-says-hidden-workers-are-being-excluded/',
  },
];

export const LANGUAGE_SOURCES: Source[] = [
  {
    name: 'Workday',
    url: 'https://doc.workday.com/admin-guide/en-us/human-capital-management/recruiting/candidates/candidate-skills-match/bmj1604095304483.html',
  },
];
