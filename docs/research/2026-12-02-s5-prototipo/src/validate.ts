// PROTOTYPE (spike S5, #11): throwaway, not product code.
import { plainToInstance } from 'class-transformer';
import { validateSync, type ValidationError } from 'class-validator';

// Validates a plain object against a class-validator DTO and throws with every failing path.
export function validateDto<T extends object>(type: new () => T, value: unknown): T {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error('root: expected object');
  const instance = plainToInstance(type, value);
  const errors = validateSync(instance, { whitelist: true, forbidNonWhitelisted: true });
  if (errors.length) throw new Error(flatten(errors).join('; '));
  return instance;
}

function flatten(errors: ValidationError[], prefix = ''): string[] {
  return errors.flatMap((error) => {
    const path = prefix ? `${prefix}.${error.property}` : error.property;
    const own = Object.values(error.constraints ?? {}).map((message) => `${path}: ${message}`);
    return [...own, ...flatten(error.children ?? [], path)];
  });
}
