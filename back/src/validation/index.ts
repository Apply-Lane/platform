import { Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength, ValidateIf } from 'class-validator';
import { ProblemException } from '../problem/index.js';

/** PostgreSQL no acepta el carácter nulo ni un surrogate suelto, que a veces vienen en un texto pegado. */
const storable = (text: string) => text.replaceAll('\u0000', '').replace(/\p{Surrogate}/gu, '');

const transformText = (change: (text: string) => string | null) => {
  const apply = (value: unknown) => (typeof value === 'string' ? change(value) : value);
  return Transform(({ value }) => (Array.isArray(value) ? value.map(apply) : apply(value)));
};

/** `trim()` no saca los caracteres de ancho cero, como U+200B. */
const VISIBLE = /[^\p{C}\p{Z}]/u;

const clean = (text: string) => (VISIBLE.test(text) ? storable(text).trim() : '');

/** Un texto, o una lista de textos, que se edita con guardado automático: no se recorta, porque se está escribiendo. */
export const storableText = () => transformText(storable);

export const requiredText = (max: number, description: string) => (target: object, key: string) => {
  ApiProperty({ minLength: 1, maxLength: max, description })(target, key);
  transformText(clean)(target, key);
  IsNotEmpty()(target, key);
  IsString()(target, key);
  MaxLength(max)(target, key);
};

/** Un texto que puede faltar: en blanco es `null`. Si el campo se puede omitir lo decide el DTO. */
export const nullableText = (max: number, description: string) => (target: object, key: string) => {
  ApiProperty({ type: String, nullable: true, maxLength: max, description })(target, key);
  transformText((text) => clean(text) || null)(target, key);
  ValidateIf((_, value) => value !== null)(target, key);
  IsString()(target, key);
  MaxLength(max)(target, key);
};

/** El `:id` de la ruta. Uno que no es un uuid no existe: 404, no 400. */
export function IdParam(): ParameterDecorator {
  return Param('id', new ParseUUIDPipe({ exceptionFactory: () => new ProblemException('not_found') }));
}
