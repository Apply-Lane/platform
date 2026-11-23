import { ValidationPipe, type ValidationError } from '@nestjs/common';
import { FIELD_PROBLEMS, type FieldProblemCode } from './problem-codes.js';
import type { FieldProblemDto } from './problem.dto.js';
import { ProblemException } from './problem.exception.js';

/**
 * Qué `code` de campo le corresponde a cada regla de `class-validator`. Las
 * reglas que no figuran dan `invalid`.
 */
const CONSTRAINT_CODES: Record<string, FieldProblemCode> = {
  whitelistValidation: 'unknown',
  isDefined: 'required',
  isNotEmpty: 'required',
  minLength: 'too_short',
  arrayMinSize: 'too_short',
  maxLength: 'too_long',
  arrayMaxSize: 'too_long',
};

/** Un campo puede romper varias reglas a la vez; se informa la primera de esta lista. */
const PRIORITY: FieldProblemCode[] = ['unknown', 'required', 'invalid', 'too_short', 'too_long'];

export function fieldProblems(errors: ValidationError[], path = ''): FieldProblemDto[] {
  return errors.flatMap((error) => {
    const field = path ? `${path}.${error.property}` : error.property;
    const broken = Object.keys(error.constraints ?? {}).map((rule) => CONSTRAINT_CODES[rule] ?? 'invalid');
    const code = PRIORITY.find((candidate) => broken.includes(candidate));
    return [
      ...(code ? [{ field, code, detail: FIELD_PROBLEMS[code] }] : []),
      ...fieldProblems(error.children ?? [], field),
    ];
  });
}

/**
 * Validación de toda entrada de la API. Un campo que el DTO no declara se
 * rechaza en vez de descartarse, y los errores salen como `validation_failed`
 * con un problema por campo.
 */
export function strictValidationPipe() {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: (errors) => {
      const problems = fieldProblems(errors);
      const names = problems.map((problem) => `«${problem.field}»`).join(', ');
      return new ProblemException('validation_failed', `Hay campos con problemas: ${names}.`, problems);
    },
  });
}
