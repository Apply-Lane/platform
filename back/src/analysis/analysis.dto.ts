import { ApiProperty } from '@nestjs/swagger';
import { IsDefined, IsUUID } from 'class-validator';
import { calendarDate } from '../validation/index.js';
import { ParsingDto, RequirementsDto, type AnalysisResult } from './analysis-result.dto.js';

export class CreateAnalysisDto {
  @ApiProperty({ format: 'uuid', description: 'El CV base con el que se compara la oferta.' })
  @IsDefined()
  @IsUUID()
  cvId: string;

  @ApiProperty({
    type: String,
    format: 'date',
    description: 'Hoy en la zona horaria del usuario, `YYYY-MM-DD`. Hasta ese día cuenta un puesto actual.',
  })
  @IsDefined()
  @calendarDate()
  today: string;
}

export class AnalysisSummaryDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'uuid' }) jobPostingId: string;
  @ApiProperty({ format: 'uuid' }) cvId: string;
  @ApiProperty({ description: 'El nombre actual del CV.' }) cvName: string;

  @ApiProperty({ format: 'date', description: 'El día en que se pidió, en la zona horaria del usuario.' })
  analyzedOn: string;
}

/** El resultado es el que se guardó. Lo que compara con el CV de ahora se calcula al leer. */
export class AnalysisDto extends AnalysisSummaryDto implements AnalysisResult {
  @ApiProperty({ type: 'integer', minimum: 1, description: 'La revisión del CV que se analizó.' }) cvRevision: number;
  @ApiProperty({ description: 'El CV se editó después del análisis.' }) cvChanged: boolean;

  @ApiProperty({
    type: [String],
    format: 'uuid',
    description: 'De los elementos que nombra el resultado, los que ya no están en el CV.',
  })
  removedElementIds: string[];

  @ApiProperty({ type: ParsingDto }) parsing: ParsingDto;
  @ApiProperty({ type: RequirementsDto }) requirements: RequirementsDto;
}
