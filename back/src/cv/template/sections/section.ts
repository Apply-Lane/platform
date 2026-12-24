import type { Language } from '../../../language/index.js';
import type { CvContentDto } from '../../cv-content.dto.js';

export interface TemplateSection {
  title: Record<Language, string>;
  /** El HTML de la sección sin su título, con todo dato escapado. Vacío si no hay nada para mostrar. */
  render(content: CvContentDto, language: Language): string;
}
