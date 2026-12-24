import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { randomUUID } from 'node:crypto';
import { fieldProblems, type FieldProblemDto } from '../problem/index.js';
import { CV_SCHEMA_VERSION, CvContentDto } from './cv-content.dto.js';

export type CvContentValidation =
  { content: CvContentDto; problems: [] } | { content?: undefined; problems: FieldProblemDto[] };

export function validateCvContent(raw: unknown): CvContentValidation {
  const content = plainToInstance(CvContentDto, raw);
  const errors = validateSync(content, { whitelist: true, forbidNonWhitelisted: true });
  const problems = [...fieldProblems(errors), ...duplicateIds(raw)];
  return problems.length ? { problems } : { content, problems: [] };
}

export function emptyCvContent(): CvContentDto {
  return {
    schemaVersion: CV_SCHEMA_VERSION,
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
}

/** El mismo contenido para un CV independiente: ningún elemento comparte su identidad (ADR-0005, decisión 7). */
export function withNewIds(content: CvContentDto): CvContentDto {
  return JSON.parse(JSON.stringify(content), (key, value) => (key === 'id' ? randomUUID() : value));
}

function duplicateIds(raw: unknown): FieldProblemDto[] {
  const seen = new Map<string, string>();
  const problems: FieldProblemDto[] = [];
  const visit = (node: unknown, path: string) => {
    if (Array.isArray(node)) return node.forEach((child, index) => visit(child, `${path}.${index}`));
    if (!node || typeof node !== 'object') return;
    for (const [key, value] of Object.entries(node)) {
      const field = path ? `${path}.${key}` : key;
      if (key === 'id' && typeof value === 'string') {
        const first = seen.get(value);
        if (first) problems.push({ field, code: 'invalid', detail: `El id ya se usa en «${first}».` });
        else seen.set(value, field);
      } else {
        visit(value, field);
      }
    }
  };
  visit(raw, '');
  return problems;
}
