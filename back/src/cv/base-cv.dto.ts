import { ApiProperty } from '@nestjs/swagger';
import { IsDefined, IsIn } from 'class-validator';
import { LANGUAGE_PROPERTY, LANGUAGES, type Language } from '../language/index.js';
import { requiredText } from '../validation/index.js';
import { CvContentDto } from './cv-content.dto.js';

export class CreateBaseCvDto {
  @requiredText(200, 'Nombre con el que el usuario reconoce el CV base. No sale en el CV.') name: string;

  @ApiProperty({ ...LANGUAGE_PROPERTY, description: 'Idioma en el que está escrito el CV.' })
  @IsDefined()
  @IsIn(LANGUAGES)
  language: Language;
}

export class BaseCvSummaryDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty(LANGUAGE_PROPERTY) language: Language;

  @ApiProperty({ format: 'date-time', description: 'Fecha y hora de la última edición, ISO 8601 en UTC.' })
  updatedAt: string;
}

export class BaseCvDto extends BaseCvSummaryDto {
  @ApiProperty({ type: 'integer', minimum: 1, description: 'Sube con cada guardado del contenido.' })
  revision: number;

  @ApiProperty({ type: CvContentDto }) content: CvContentDto;
}
