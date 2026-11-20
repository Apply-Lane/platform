import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  FIELD_PROBLEM_CODES,
  PROBLEM_CODES,
  type FieldProblemCode,
  type ProblemCode,
} from './problem-codes.js';

export class FieldProblemDto {
  @ApiProperty({
    description: 'Campo del cuerpo con el problema. Los anidados van con puntos: `items.0.title`.',
  })
  field: string;

  @ApiProperty({ enum: FIELD_PROBLEM_CODES, enumName: 'FieldProblemCode' })
  code: FieldProblemCode;

  @ApiProperty({ description: 'Explicación para quien lee la respuesta cruda.' })
  detail: string;
}

/**
 * Forma única de todo error de la API: «problem details» (RFC 9457) con dos
 * extensiones, `code` y `errors`. Se sirve como `application/problem+json`.
 */
export class ProblemDto {
  @ApiProperty({ description: 'Estado HTTP de la respuesta.', example: 404 })
  status: number;

  @ApiProperty({
    enum: PROBLEM_CODES,
    enumName: 'ProblemCode',
    description: 'Identificador estable del error. El front elige el texto a mostrar según este valor.',
  })
  code: ProblemCode;

  @ApiProperty({ description: 'Resumen corto, igual para todos los errores con el mismo `code`.' })
  title: string;

  @ApiProperty({ description: 'Qué pasó en este pedido. Nunca incluye detalles internos.' })
  detail: string;

  @ApiPropertyOptional({
    type: [FieldProblemDto],
    description: 'Solo en `validation_failed`: los campos con problemas.',
  })
  errors?: FieldProblemDto[];
}
