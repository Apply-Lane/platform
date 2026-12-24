import { ApiProperty } from '@nestjs/swagger';
import { LANGUAGE_PROPERTY, type Language } from '../language/index.js';

/** Los que se evalúan sobre el contenido del CV. */
export const CONTENT_CHECKS = ['contact', 'section_titles', 'jobs', 'plain_text', 'no_references'] as const;

/** Los que cumple todo CV exportado, porque dependen solo del template (ADR-0007). */
export const TEMPLATE_CHECKS = [
  'text_layer',
  'file_size',
  'contact_in_body',
  'single_column',
  'date_format',
  'no_graphics',
] as const;

export const PARSING_CHECKS = [...CONTENT_CHECKS, ...TEMPLATE_CHECKS] as const;
export type ParsingCheck = (typeof PARSING_CHECKS)[number];

const CHECK_STATUSES = ['passed', 'failed', 'guaranteed'] as const;

export const FINDING_CODES = [
  'email_missing',
  'email_invalid',
  'email_repeated',
  'phone_missing',
  'phone_invalid',
  'phone_repeated',
  'section_title_missing',
  'section_title_combined',
  'section_title_unusual',
  'role_missing',
  'company_missing',
  'start_missing',
  'end_missing',
  'month_missing',
  'date_invalid',
  'dates_inverted',
  'current_not_started',
  'odd_characters',
  'spaced_letters',
  'references',
] as const;
export type FindingCode = (typeof FINDING_CODES)[number];

/** Dónde está en el CV lo que se encontró. */
export class CvLocationDto {
  @ApiProperty({
    description: 'La ruta del campo, como al guardar el CV: `content.experience.1.dates.end`. Es la del CV analizado.',
  })
  field: string;

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'El id del elemento del CV. `null` en los datos de contacto, que no tienen.',
  })
  elementId: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Con qué se reconoce: el puesto y la empresa, el proyecto, el título de la sección.',
  })
  name: string | null;
}

export class FindingDto extends CvLocationDto {
  @ApiProperty({ enum: FINDING_CODES, enumName: 'FindingCode' }) code: FindingCode;

  @ApiProperty({ type: String, nullable: true, description: 'El fragmento que causó el hallazgo, si ayuda a verlo.' })
  excerpt: string | null;
}

export class ParsingCheckDto {
  @ApiProperty({ enum: PARSING_CHECKS, enumName: 'ParsingCheck' }) check: ParsingCheck;

  @ApiProperty({
    enum: CHECK_STATUSES,
    enumName: 'CheckStatus',
    description: '`guaranteed`: lo cumple siempre el template, sin mirar el CV.',
  })
  status: (typeof CHECK_STATUSES)[number];

  @ApiProperty({ type: [FindingDto], description: 'Vacío salvo con `failed`.' }) findings: FindingDto[];
}

export class ParsingDto {
  @ApiProperty({ type: [ParsingCheckDto], description: 'Un chequeo que no aplica a este CV no viene.' })
  checks: ParsingCheckDto[];
}

const MONTH = { pattern: '^\\d{4}-\\d{2}$' };

export class ExperienceDto {
  @ApiProperty({
    type: 'integer',
    minimum: 0,
    description: 'Meses con algún puesto, hasta el día del análisis. Dos puestos a la vez cuentan una sola vez.',
  })
  months: number;

  @ApiProperty({
    type: 'integer',
    minimum: 0,
    description: 'Puestos que no se sumaron porque a sus fechas les falta algo o no son válidas.',
  })
  uncountedJobs: number;

  @ApiProperty({
    type: 'integer',
    minimum: 0,
    description: 'Puestos con fechas completas que empiezan después de hoy.',
  })
  notStartedJobs: number;
}

/** Más de seis meses sin ningún puesto. Apunta al fin del puesto anterior, salvo que otro pueda cubrirla. */
export class GapDto extends CvLocationDto {
  @ApiProperty({ ...MONTH, description: 'Primer mes sin ningún puesto, `YYYY-MM`.' }) from: string;
  @ApiProperty({ ...MONTH, description: 'Último mes sin ningún puesto, `YYYY-MM`.' }) to: string;
  @ApiProperty({ type: 'integer', minimum: 7 }) months: number;
  @ApiProperty({ description: 'No hay un puesto posterior.' }) untilToday: boolean;

  @ApiProperty({
    description:
      'A otro puesto le faltan fechas, o no son válidas, y pudo durar ese tiempo: no se sabe si hubo brecha. `field` apunta a la fecha a corregir de ese puesto.',
  })
  mayBeCovered: boolean;
}

export class LanguageMatchDto {
  @ApiProperty(LANGUAGE_PROPERTY) cv: Language;
  @ApiProperty(LANGUAGE_PROPERTY) jobPosting: Language;
  @ApiProperty({ description: 'La oferta está en inglés y el CV no. Al revés no se avisa.' }) needsEnglishCv: boolean;
}

/** Lo que se calcula del CV sin el LLM. Va dentro de Requisitos (D02, #68, pregunta 4, a confirmar). */
export class ComputedDataDto {
  @ApiProperty({ type: ExperienceDto }) experience: ExperienceDto;
  @ApiProperty({ type: [GapDto] }) gaps: GapDto[];
  @ApiProperty({ type: LanguageMatchDto }) language: LanguageMatchDto;
}

export class RequirementsDto {
  @ApiProperty({ type: ComputedDataDto }) computed: ComputedDataDto;
}

/** Una propiedad por categoría del alcance §5.3. Se guarda tal cual: una que se sume después es opcional. */
export interface AnalysisResult {
  parsing: ParsingDto;
  requirements: RequirementsDto;
}
