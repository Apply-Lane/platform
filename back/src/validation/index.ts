import { Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsISO8601, IsNotEmpty, IsString, Matches, MaxLength, ValidateIf } from 'class-validator';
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

/**
 * Un texto, o una lista de textos, que se edita con guardado automático: no se recorta, porque se está escribiendo.
 * `change` es lo que su módulo le corrige además.
 */
export const storableText = (change = (text: string) => text) => transformText((text) => change(storable(text)));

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

/** Un campo que se puede omitir. `IsOptional` dejaría pasar también `null`. */
export const ifSent = () => ValidateIf((_, value) => value !== undefined);

/** Un día sin hora, `YYYY-MM-DD`. */
export const calendarDate = () => (target: object, key: string) => {
  Matches(/^\d{4}-\d{2}-\d{2}$/)(target, key);
  IsISO8601({ strict: true })(target, key);
};

/** El `:id` de la ruta. Uno que no es un uuid no existe: 404, no 400. */
export function IdParam(name = 'id'): ParameterDecorator {
  return Param(name, new ParseUUIDPipe({ exceptionFactory: () => new ProblemException('not_found') }));
}
