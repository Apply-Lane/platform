export const LANGUAGES = ['es', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];

const COMMON_WORDS: Record<Language, Set<string>> = {
  es: new Set('el la los las de del en y que con para por un una es su se al como más o nuestro sobre'.split(' ')),
  en: new Set('the of and to in for with a an is are you your we our on as be will or at this that'.split(' ')),
};

/** Cuenta palabras frecuentes de cada idioma. Las ofertas en español suelen traer términos en inglés, que no cuentan. */
export function detectLanguage(text: string): Language {
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
  const count = (language: Language) => words.filter((word) => COMMON_WORDS[language].has(word)).length;
  return count('en') > count('es') ? 'en' : 'es';
}
