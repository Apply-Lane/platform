import { Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { ProblemException } from '../problem/index.js';

/** PostgreSQL no acepta el carácter nulo ni un surrogate suelto, que a veces vienen en un texto pegado. */
const storable = (text: string) => text.replaceAll('\u0000', '').replace(/\p{Surrogate}/gu, '');

const transformText = (change: (text: string) => string) => {
  const apply = (value: unknown) => (typeof value === 'string' ? change(value) : value);
  return Transform(({ value }) => (Array.isArray(value) ? value.map(apply) : apply(value)));
};

/** `trim()` no saca los caracteres de ancho cero, como U+200B. */
const VISIBLE = /[^\p{C}\p{Z}]/u;

const clean = () => transformText((text) => (VISIBLE.test(text) ? storable(text).trim() : ''));

/** Un texto, o una lista de textos, que se edita con guardado automático: no se recorta, porque se está escribiendo. */
export const storableText = () => transformText(storable);

export const requiredText = (max: number, description: string) => (target: object, key: string) => {
  ApiProperty({ minLength: 1, maxLength: max, description })(target, key);
  clean()(target, key);
  IsNotEmpty()(target, key);
  IsString()(target, key);
  MaxLength(max)(target, key);
};

/** El `:id` de la ruta. Uno que no es un uuid no existe: 404, no 400. */
export function IdParam(): ParameterDecorator {
  return Param('id', new ParseUUIDPipe({ exceptionFactory: () => new ProblemException('not_found') }));
}
