import { Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { ProblemException } from '../problem/index.js';

/** PostgreSQL no acepta el carácter nulo, que a veces viene en un texto pegado. */
const clean = () =>
  Transform(({ value }) => (typeof value === 'string' ? value.replaceAll('\u0000', '').trim() : value));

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
