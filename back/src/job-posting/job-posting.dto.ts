import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDefined, IsIn, IsISO8601, IsOptional, Matches, ValidateIf } from 'class-validator';
import { LANGUAGE_PROPERTY, LANGUAGES, type Language } from '../language/index.js';
import { requiredText } from '../validation/index.js';

const SHORT = 200;
export const MAX_TEXT_LENGTH = 50_000;
const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;

const calendarDate = () => (target: object, key: string) => {
  Matches(CALENDAR_DATE)(target, key);
  IsISO8601({ strict: true })(target, key);
};

const PUBLISHED_ON = {
  type: String,
  format: 'date',
  nullable: true,
  description: 'Fecha de publicación, `YYYY-MM-DD`. `null` si no se conoce.',
} as const;

export class CreateJobPostingDto {
  @requiredText(SHORT, 'Empresa que publica la oferta.') company: string;
  @requiredText(SHORT, 'Puesto que se ofrece.') role: string;
  @requiredText(MAX_TEXT_LENGTH, 'Texto original de la oferta. Es texto plano, nunca HTML.') text: string;

  @ApiPropertyOptional(PUBLISHED_ON)
  @IsOptional()
  @calendarDate()
  publishedOn?: string | null;

  @ApiPropertyOptional({ ...LANGUAGE_PROPERTY, description: 'Idioma de la oferta. Si falta, se detecta del texto.' })
  @IsOptional()
  @IsIn(LANGUAGES)
  language?: Language;
}

export class UpdateJobPostingDto {
  @requiredText(SHORT, 'Empresa que publica la oferta.') company: string;
  @requiredText(SHORT, 'Puesto que se ofrece.') role: string;

  @ApiProperty(PUBLISHED_ON)
  @ValidateIf((dto) => dto.publishedOn !== null)
  @IsDefined()
  @calendarDate()
  publishedOn: string | null;

  @ApiProperty(LANGUAGE_PROPERTY)
  @IsDefined()
  @IsIn(LANGUAGES)
  language: Language;
}

export class JobPostingSummaryDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() company: string;
  @ApiProperty() role: string;
  @ApiProperty(PUBLISHED_ON) publishedOn: string | null;
  @ApiProperty(LANGUAGE_PROPERTY) language: Language;

  @ApiProperty({ format: 'date-time', description: 'Fecha y hora de carga, ISO 8601 en UTC.' })
  createdAt: string;
}

export class JobPostingDto extends JobPostingSummaryDto {
  @ApiProperty({ description: 'Texto original de la oferta. Es texto plano, nunca HTML.' }) text: string;
}
