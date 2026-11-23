import { createHash } from 'node:crypto';

export type DateRange = { start: string | null; end: string | null; current: boolean };
export type Bullet = { id: string; text: string };
export type Location = string | { city: string; country: string | null };

export type CvContent = {
  schemaVersion: number;
  contact: {
    fullName: string;
    headline?: string;
    email?: string;
    phone?: string;
    location?: Location;
    links: { id: string; label: string; url: string }[];
  };
  summary: { id: string; text: string } | null;
  experience: { id: string; company: string; role: string; location?: string; dates: DateRange; bullets: Bullet[] }[];
  education: { id: string; institution: string; degree: string; area?: string; dates: DateRange; bullets: Bullet[] }[];
  skills: { id: string; name: string; skills: { id: string; name: string }[] }[];
  projects: { id: string; name: string; url?: string; dates?: DateRange; technologies: string[]; bullets: Bullet[] }[];
  languages: { id: string; language: string; level: string }[];
  certifications: { id: string; name: string; issuer?: string; date?: string; url?: string }[];
  customSections: {
    id: string;
    title: string;
    items: { id: string; title: string; subtitle?: string; dates?: DateRange; bullets: Bullet[] }[];
  }[];
};

export type ElementRef = { itemId: string; field?: string };

export interface CvStore {
  createBase(content: CvContent): Promise<string>;
  read(cvId: string): Promise<{ content: CvContent; revision: number }>;
  save(cvId: string, content: CvContent, expectedRevision: number): Promise<number>;
  editElement(cvId: string, ref: ElementRef, value: unknown): Promise<void>;
  deriveVersion(baseId: string): Promise<string>;
  freezeSubmitted(versionId: string): Promise<string>;
  readSubmitted(id: string): Promise<CvContent>;
}

export class RevisionConflict extends Error {
  constructor(cvId: string, expected: number) {
    super(`Cv ${cvId} is not at revision ${expected}`);
  }
}

export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

export function sha256(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}
