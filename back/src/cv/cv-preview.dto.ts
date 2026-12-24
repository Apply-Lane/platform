import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDefined, IsIn, IsObject, ValidateNested } from 'class-validator';
import { LANGUAGE_PROPERTY, LANGUAGES, type Language } from '../language/index.js';
import { CvContentDto } from './cv-content.dto.js';

export class PreviewCvDto {
  @ApiProperty({ ...LANGUAGE_PROPERTY, description: 'Idioma de los títulos de sección.' })
  @IsDefined()
  @IsIn(LANGUAGES)
  language: Language;

  @ApiProperty({ type: CvContentDto, description: 'El documento como está en el editor, sin guardar.' })
  @IsObject()
  @ValidateNested()
  @Type(() => CvContentDto)
  content: CvContentDto;
}

export class CvPreviewDto {
  @ApiProperty({ description: 'El `<main>` del papel, con todo dato escapado. Va dentro del `<body>` de la cáscara.' })
  html: string;
}
