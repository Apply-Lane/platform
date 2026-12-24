import type { Language } from '../../../language/index.js';
import type { CvContentDto } from '../../cv-content.dto.js';
import { sectionTitle } from '../html.js';

export interface PaperSection {
  /** Texto sin escapar. */
  title: string;
  /** El HTML de la sección sin su título, con todo dato escapado. */
  html: string;
}

export interface TemplateSection {
  /** Lo que el CV tiene para mostrar, en orden. Vacío si no hay nada. */
  render(content: CvContentDto, language: Language): PaperSection[];
}

export function renderSection({ title, html }: PaperSection): string {
  return `<section><h2>${sectionTitle(title)}</h2>${html}</section>`;
}
