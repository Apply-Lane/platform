import { visibleAddress } from './contact-format.js';
import type { CvContentDto } from './cv-content.dto.js';

type ListSection = Exclude<keyof CvContentDto, 'schemaVersion' | 'contact' | 'summary'>;
type Item<Section extends ListSection> = CvContentDto[Section][number];

/** Qué elementos salen en el papel. Es la única regla: el template imprime estos, y el análisis revisa estos. */
const RULES: { [Section in ListSection]: (item: Item<Section>) => boolean } = {
  experience: hasContent,
  education: hasContent,
  projects: hasContent,
  skills: ({ skills }) => skills.some(hasContent),
  languages: hasContent,
  certifications: hasContent,
  customSections: ({ title, items }) => title.trim() !== '' && items.some(hasContent),
};
const LIST_SECTIONS = Object.keys(RULES) as ListSection[];

export function isPrinted<Section extends ListSection>(section: Section, item: Item<Section>): boolean {
  return RULES[section](item);
}

/** El contenido sin los elementos que no salen en el papel. */
export function printedContent(content: CvContentDto): CvContentDto {
  const only = <Section extends ListSection>(section: Section) =>
    (content[section] as Item<Section>[]).filter((item) => isPrinted(section, item));
  return { ...content, ...Object.fromEntries(LIST_SECTIONS.map((section) => [section, only(section)])) };
}

/** Los textos que salen en el papel, con su ruta en el documento completo. */
export function printedTexts(content: CvContentDto): [path: string, text: string][] {
  return [
    ...texts(content.contact, 'contact'),
    ...texts(content.summary, 'summary'),
    ...LIST_SECTIONS.flatMap((section) =>
      (content[section] as Item<typeof section>[]).flatMap((item, index) =>
        isPrinted(section, item as never) ? texts(item, `${section}.${index}`) : [],
      ),
    ),
  ];
}

/** Si tiene algo cargado para mostrar: un texto, una fecha o «en curso». */
export function hasContent(node: unknown): boolean {
  if (typeof node === 'string') return node.trim() !== '';
  if (!node || typeof node !== 'object') return node === true;
  return Object.entries(node).some(([key, value]) => {
    if (key === 'url') return visibleAddress(value) !== '';
    return key !== 'id' && hasContent(value);
  });
}

/** De un link sale la dirección y no el nombre (`label`). */
const NOT_PRINTED = ['id', 'label'];

function texts(node: unknown, path: string): [path: string, text: string][] {
  if (typeof node === 'string') return [[path, node]];
  if (!node || typeof node !== 'object') return [];
  return Object.entries(node)
    .filter(([key]) => !NOT_PRINTED.includes(key))
    .flatMap(([key, value]) => texts(value, `${path}.${key}`));
}
