import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { BaseCv, CvContent } from '@/api/client';

/** El CV de ejemplo del back, con todas las secciones. */
export const fullContent: CvContent = JSON.parse(
  readFileSync(path.resolve(import.meta.dirname, '../../../back/test/fixtures/cv/cv-es.json'), 'utf8'),
);

export const emptyContent: CvContent = {
  schemaVersion: 1,
  contact: { fullName: '', links: [] },
  summary: null,
  experience: [],
  education: [],
  projects: [],
  skills: [],
  languages: [],
  certifications: [],
  customSections: [],
};

export const baseCv: BaseCv = {
  id: '00000000-0000-4000-8000-0000000000b1',
  name: 'Backend',
  language: 'es',
  updatedAt: '2026-12-20T15:00:00.000Z',
  revision: 1,
  warnings: [],
  content: emptyContent,
};
