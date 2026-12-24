import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDefined, IsIn, IsISO8601, IsOptional, Matches, ValidateIf } from 'class-validator';
import { LANGUAGE_PROPERTY, LANGUAGES, type Language } from '../language/index.js';
import { nullableText, requiredText } from '../validation/index.js';

export const SHORT_TEXT_LENGTH = 200;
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

const LOCATION = 'Lugar del puesto, como lo dice la oferta. `null` si no se conoce.';

export class CreateJobPostingDto {
  @requiredText(SHORT_TEXT_LENGTH, 'Empresa que publica la oferta.') company: string;
  @requiredText(SHORT_TEXT_LENGTH, 'Puesto que se ofrece.') role: string;

  @nullableText(SHORT_TEXT_LENGTH, LOCATION)
  @ApiPropertyOptional()
  @IsOptional()
  location?: string | null;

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
  @requiredText(SHORT_TEXT_LENGTH, 'Empresa que publica la oferta.') company: string;
  @requiredText(SHORT_TEXT_LENGTH, 'Puesto que se ofrece.') role: string;
  @nullableText(SHORT_TEXT_LENGTH, LOCATION) @IsDefined() location: string | null;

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
  @ApiProperty({ type: String, nullable: true, description: LOCATION }) location: string | null;
  @ApiProperty({ description: 'Texto original de la oferta. Es texto plano, nunca HTML.' }) text: string;
}

export class ExtractJobPostingDto {
  @requiredText(MAX_TEXT_LENGTH, 'Texto de la oferta, como se pegó.') text: string;

  @ApiProperty({
    type: String,
    format: 'date',
    description: 'Hoy en la zona horaria del usuario, `YYYY-MM-DD`. Desde ese día se calcula una fecha relativa.',
  })
  @IsDefined()
  @calendarDate()
  today: string;
}

/** Lo que la oferta no dice es `null`. */
export class JobPostingExtractionDto {
  @ApiProperty({ type: String, nullable: true }) company: string | null;
  @ApiProperty({ type: String, nullable: true }) role: string | null;
  @ApiProperty({ type: String, nullable: true, description: LOCATION }) location: string | null;
  @ApiProperty(PUBLISHED_ON) publishedOn: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'El fragmento del que salió `publishedOn`, si hay que revisarla: no es una fecha exacta («hace 3 días») o la oferta no dice que sea la de publicación.',
  })
  publishedOnEstimatedFrom: string | null;
}
