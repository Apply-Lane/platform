import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsDefined,
  IsIn,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { LANGUAGES, type Language } from './language.js';

const SHORT = 200;
export const MAX_TEXT_LENGTH = 50_000;
const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** PostgreSQL no acepta el carácter nulo, que a veces viene en un texto pegado. */
const clean = () =>
  Transform(({ value }) => (typeof value === 'string' ? value.replaceAll('\u0000', '').trim() : value));

const requiredText = (max: number, description: string) => (target: object, key: string) => {
  ApiProperty({ minLength: 1, maxLength: max, description })(target, key);
  clean()(target, key);
  IsNotEmpty()(target, key);
  IsString()(target, key);
  MaxLength(max)(target, key);
};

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

const LANGUAGE = { enum: LANGUAGES, enumName: 'Language' } as const;

export class CreateJobPostingDto {
  @requiredText(SHORT, 'Empresa que publica la oferta.') company: string;
  @requiredText(SHORT, 'Puesto que se ofrece.') role: string;
  @requiredText(MAX_TEXT_LENGTH, 'Texto original de la oferta. Es texto plano, nunca HTML.') text: string;

  @ApiPropertyOptional(PUBLISHED_ON)
  @IsOptional()
  @calendarDate()
  publishedOn?: string | null;

  @ApiPropertyOptional({ ...LANGUAGE, description: 'Idioma de la oferta. Si falta, se detecta del texto.' })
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

  @ApiProperty(LANGUAGE)
  @IsDefined()
  @IsIn(LANGUAGES)
  language: Language;
}

export class JobPostingSummaryDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() company: string;
  @ApiProperty() role: string;
  @ApiProperty(PUBLISHED_ON) publishedOn: string | null;
  @ApiProperty(LANGUAGE) language: Language;

  @ApiProperty({ format: 'date-time', description: 'Fecha y hora de carga, ISO 8601 en UTC.' })
  createdAt: string;
}

export class JobPostingDto extends JobPostingSummaryDto {
  @ApiProperty({ description: 'Texto original de la oferta. Es texto plano, nunca HTML.' }) text: string;
}
