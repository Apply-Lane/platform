import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { fieldProblems, type FieldProblemDto } from '../problem/index.js';
import { CvContentDto } from './cv-content.dto.js';

export type CvContentValidation =
  | { content: CvContentDto; problems: [] }
  | { content?: undefined; problems: FieldProblemDto[] };

/** Valida un contenido de CV con el mismo criterio que la API: campos desconocidos, formatos e ids únicos. */
export function validateCvContent(raw: unknown): CvContentValidation {
  const content = plainToInstance(CvContentDto, raw);
  const errors = validateSync(content, { whitelist: true, forbidNonWhitelisted: true });
  const problems = [...fieldProblems(errors), ...duplicateIds(raw)];
  return problems.length ? { problems } : { content, problems: [] };
}

/** Los ids que se repiten dentro de un CV, informados en la segunda aparición. */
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
