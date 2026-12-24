import type { Language } from '@/api/client';

export const LANGUAGE_NAMES: Record<Language, string> = { es: 'Español', en: 'Inglés' };

export function LanguageOptions() {
  return Object.entries(LANGUAGE_NAMES).map(([language, name]) => (
    <option key={language} value={language}>
      {name}
    </option>
  ));
}
