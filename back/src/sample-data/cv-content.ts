import type { CvContentDto } from '../cv/index.js';
import { sampleId } from './sample-id.js';

type WithoutIds<T> = T extends (infer Item)[]
  ? WithoutIds<Item>[]
  : T extends object
    ? { [Key in keyof T as Key extends 'id' ? never : Key]: WithoutIds<T[Key]> }
    : T;

export type SampleCvContent = WithoutIds<Omit<CvContentDto, 'schemaVersion'>>;

/** Completa el `id` de cada elemento del CV a partir de su lugar en el documento. */
export function withIds(cv: string, content: SampleCvContent): CvContentDto {
  const visit = (node: unknown, path: string, isElement: boolean): unknown => {
    if (Array.isArray(node)) return node.map((item, index) => visit(item, `${path}.${index}`, true));
    if (!node || typeof node !== 'object') return node;
    const fields = Object.entries(node).map(([key, value]) => [key, visit(value, `${path}.${key}`, key === 'summary')]);
    return { ...(isElement && { id: sampleId('cv-element', cv, path) }), ...Object.fromEntries(fields) };
  };
  return { schemaVersion: 1, ...(visit(content, '', false) as Omit<CvContentDto, 'schemaVersion'>) };
}
