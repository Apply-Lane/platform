import { ApiProperty, ApiPropertyOptional, type ApiPropertyOptions } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDefined, IsIn, IsInt, IsObject, Max, Min, ValidateNested } from 'class-validator';
import { LANGUAGE_PROPERTY, LANGUAGES, type Language } from '../language/index.js';
import { FieldProblemDto } from '../problem/index.js';
import { ifSent, requiredText } from '../validation/index.js';
import { CvContentDto } from './cv-content.dto.js';

export class CreateBaseCvDto {
  @requiredText(200, 'Nombre con el que el usuario reconoce el CV base. No sale en el CV.') name: string;

  @ApiProperty({ ...LANGUAGE_PROPERTY, description: 'Idioma en el que está escrito el CV.' })
  @IsDefined()
  @IsIn(LANGUAGES)
  language: Language;
}

export class DuplicateBaseCvDto extends CreateBaseCvDto {}

export class UpdateBaseCvDto {
  @requiredText(200, 'Si falta, no cambia.') @ApiPropertyOptional() @ifSent() name?: string;

  @ApiPropertyOptional({ ...LANGUAGE_PROPERTY, description: 'Si falta, no cambia.' })
  @ifSent()
  @IsIn(LANGUAGES)
  language?: Language;
}

export class BaseCvSummaryDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty(LANGUAGE_PROPERTY) language: Language;

  @ApiProperty({ format: 'date-time', description: 'Fecha y hora de la última edición, ISO 8601 en UTC.' })
  updatedAt: string;
}

const REVISION = {
  type: 'integer',
  minimum: 1,
  description: 'Sube con cada cambio que se ve en el papel: el contenido o el idioma.',
} as const;
const WARNINGS: ApiPropertyOptions = {
  type: () => [FieldProblemDto],
  description:
    'Campos obligatorios sin completar o con un valor que no es válido. No bloquean el guardado; `field` se nombra como al guardar.',
};

export class BaseCvDto extends BaseCvSummaryDto {
  @ApiProperty(REVISION) revision: number;
  @ApiProperty({ type: CvContentDto }) content: CvContentDto;
  @ApiProperty(WARNINGS) warnings: FieldProblemDto[];
}

/** La revisión más alta que entra en su columna, un entero de 32 bits. */
const MAX_REVISION = 2 ** 31 - 1;

export class SaveCvContentDto {
  @ApiProperty({
    type: 'integer',
    minimum: 1,
    maximum: MAX_REVISION,
    description: 'La revisión que se leyó. Si ya no es la última, 409.',
  })
  @IsInt()
  @Min(1)
  @Max(MAX_REVISION)
  revision: number;

  @ApiProperty({ type: CvContentDto, description: 'El documento entero: lo que no viene se borra.' })
  @IsObject()
  @ValidateNested()
  @Type(() => CvContentDto)
  content: CvContentDto;
}

export class SavedCvContentDto {
  @ApiProperty(REVISION) revision: number;
  @ApiProperty({ format: 'date-time' }) updatedAt: string;
  @ApiProperty(WARNINGS) warnings: FieldProblemDto[];
}
