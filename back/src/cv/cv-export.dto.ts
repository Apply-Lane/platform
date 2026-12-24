import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Min } from 'class-validator';

export class ExportCvDto {
  @ApiProperty({
    type: 'integer',
    minimum: 1,
    description: 'La revisión que el usuario está viendo. Si ya no es la última, 409.',
  })
  @IsInt()
  @Min(1)
  revision: number;
}

export class CvExportDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ type: 'integer', minimum: 1, description: 'La revisión del CV que se imprimió.' }) revision: number;
  @ApiProperty({ format: 'date-time' }) createdAt: string;
}
