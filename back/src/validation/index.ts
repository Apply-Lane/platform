import { Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength, ValidateIf } from 'class-validator';
import { ProblemException } from '../problem/index.js';

/** `trim()` no saca los caracteres de ancho cero, como U+200B. */
const VISIBLE = /[^\p{C}\p{Z}]/u;

/** PostgreSQL no acepta el carácter nulo, que a veces viene en un texto pegado. */
const cleaned = (value: unknown) => {
  if (typeof value !== 'string') return value;
  return VISIBLE.test(value) ? value.replaceAll('\u0000', '').trim() : '';
};

export const requiredText = (max: number, description: string) => (target: object, key: string) => {
  ApiProperty({ minLength: 1, maxLength: max, description })(target, key);
  Transform(({ value }) => cleaned(value))(target, key);
  IsNotEmpty()(target, key);
  IsString()(target, key);
  MaxLength(max)(target, key);
};

/** Un texto que puede faltar: en blanco es `null`. Si el campo se puede omitir lo decide el DTO. */
export const nullableText = (max: number, description: string) => (target: object, key: string) => {
  ApiProperty({ type: String, nullable: true, maxLength: max, description })(target, key);
  Transform(({ value }) => (cleaned(value) === '' ? null : cleaned(value)))(target, key);
  ValidateIf((_, value) => value !== null)(target, key);
  IsString()(target, key);
  MaxLength(max)(target, key);
};

/** El `:id` de la ruta. Uno que no es un uuid no existe: 404, no 400. */
export function IdParam(): ParameterDecorator {
  return Param('id', new ParseUUIDPipe({ exceptionFactory: () => new ProblemException('not_found') }));
}
