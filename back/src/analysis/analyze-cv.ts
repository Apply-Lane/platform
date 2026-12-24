import type { CvContentDto } from '../cv/index.js';
import type { Language } from '../language/index.js';
import type { AnalysisResultDto } from './analysis-result.dto.js';
import { experienceOf, gapsOf } from './experience.js';
import { checkParsing } from './parsing.js';

export interface AnalysisInput {
  content: CvContentDto;
  cvLanguage: Language;
  jobPostingLanguage: Language;
  /** Hoy en la zona horaria del usuario, `YYYY-MM-DD`: el resultado no depende de la hora del servidor. */
  today: string;
}

/** Lo que se sabe sin el LLM. Con la misma entrada da siempre lo mismo. */
export function analyzeCv({ content, cvLanguage, jobPostingLanguage, today }: AnalysisInput): AnalysisResultDto {
  return {
    parsing: checkParsing(content, today),
    requirements: {
      computed: {
        experience: experienceOf(content, today),
        gaps: gapsOf(content, today),
        language: {
          cv: cvLanguage,
          jobPosting: jobPostingLanguage,
          needsEnglishCv: jobPostingLanguage === 'en' && cvLanguage !== 'en',
        },
      },
    },
  };
}
