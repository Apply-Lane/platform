import { ApiProperty } from '@nestjs/swagger';
import { IsDefined, IsNotEmpty, IsUUID, ValidateBy } from 'class-validator';
import { calendarDate } from '../validation/index.js';
import { ParsingDto, RequirementsDto, type AnalysisResult } from './analysis-result.dto.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Entre todas las zonas horarias, «hoy» es la fecha del servidor o la de un día antes o después. */
const isTodaySomewhere = () =>
  ValidateBy({
    name: 'isTodaySomewhere',
    validator: {
      validate: (value) => {
        const serverToday = Date.parse(new Date().toISOString().slice(0, 10));
        return Math.abs(Date.parse(String(value)) - serverToday) <= DAY_MS;
      },
    },
  });

export class CreateAnalysisDto {
  @ApiProperty({ format: 'uuid', description: 'El CV base con el que se compara la oferta.' })
  @IsNotEmpty()
  @IsUUID()
  cvId: string;

  @ApiProperty({
    type: String,
    format: 'date',
    description: 'Hoy en la zona horaria del usuario, `YYYY-MM-DD`. Hasta ese día cuenta un puesto actual.',
  })
  @IsDefined()
  @calendarDate()
  @isTodaySomewhere()
  today: string;
}

export class AnalysisSummaryDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'uuid' }) jobPostingId: string;
  @ApiProperty({ format: 'uuid' }) cvId: string;
  @ApiProperty({ description: 'El nombre actual del CV.' }) cvName: string;

  @ApiProperty({ format: 'date', description: 'El día en que se pidió, en la zona horaria del usuario.' })
  analyzedOn: string;

  @ApiProperty({ format: 'date-time' }) createdAt: string;
}

/** El resultado es el que se guardó. Lo que compara con el CV y la oferta de ahora se calcula al leer. */
export class AnalysisDto extends AnalysisSummaryDto implements AnalysisResult {
  @ApiProperty({ type: 'integer', minimum: 1, description: 'La revisión del CV que se analizó.' }) cvRevision: number;
  @ApiProperty({ description: 'El CV se editó después del análisis.' }) cvChanged: boolean;

  @ApiProperty({
    description: 'El idioma de la oferta, lo único que se mira de ella, se corrigió después del análisis.',
  })
  jobPostingChanged: boolean;

  @ApiProperty({
    type: [String],
    format: 'uuid',
    description: 'De los elementos que nombra el resultado, los que ya no están en el CV.',
  })
  removedElementIds: string[];

  @ApiProperty({ type: ParsingDto }) parsing: ParsingDto;
  @ApiProperty({ type: RequirementsDto }) requirements: RequirementsDto;
}
