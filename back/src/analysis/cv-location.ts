import type { CvContentDto } from '../cv/index.js';
import type { CvLocationDto, FindingCode, FindingDto } from './analysis-result.dto.js';

/** Con qué se reconoce un elemento de cada sección. */
const NAMES: { [Section in keyof CvContentDto]?: (item: never) => (string | undefined)[] } = {
  experience: ({ role, company }: CvContentDto['experience'][number]) => [role, company],
  education: ({ degree, institution }: CvContentDto['education'][number]) => [degree, institution],
  projects: ({ name }: CvContentDto['projects'][number]) => [name],
  skills: ({ name }: CvContentDto['skills'][number]) => [name],
  languages: ({ language }: CvContentDto['languages'][number]) => [language],
  certifications: ({ name }: CvContentDto['certifications'][number]) => [name],
  customSections: ({ title }: CvContentDto['customSections'][number]) => [title],
};

/** `path` es la ruta en el documento, sin `content.`. El elemento es el más chico con id que contiene al campo. */
export function locate(content: CvContentDto, path: string): CvLocationDto {
  const keys = path.split('.');
  let node: unknown = content;
  let elementId: string | null = null;
  for (const key of keys) {
    node = (node as Record<string, unknown> | undefined)?.[key];
    if (hasId(node)) elementId = node.id;
  }
  return { field: `content.${path}`, elementId, name: nameOf(content, keys) };
}

export function finding(content: CvContentDto, code: FindingCode, path: string, excerpt?: string): FindingDto {
  return { code, ...locate(content, path), excerpt: excerpt ?? null };
}

/** Los ids de todos los elementos del CV. */
export function elementIds(node: unknown): string[] {
  if (!node || typeof node !== 'object') return [];
  return [...(hasId(node) ? [node.id] : []), ...Object.values(node).flatMap(elementIds)];
}

function nameOf(content: CvContentDto, [section, index]: string[]): string | null {
  const names = NAMES[section as keyof CvContentDto];
  const items = content[section as keyof CvContentDto];
  if (!names || !Array.isArray(items)) return null;
  const parts = names(items[Number(index)] as never).map((part) => part?.trim());
  return parts.filter(Boolean).join(' · ') || null;
}

function hasId(node: unknown): node is { id: string } {
  return typeof node === 'object' && node !== null && 'id' in node && typeof node.id === 'string';
}
