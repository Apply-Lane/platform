import type { Language } from '@/api/client';
import { field } from '@/forms/form-data';

export function nameAndLanguage(form: FormData) {
  return { name: field(form, 'name'), language: field(form, 'language') as Language };
}
