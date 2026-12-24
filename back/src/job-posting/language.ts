import type { Language } from '../language/index.js';

const COMMON_WORDS: Record<Language, Set<string>> = {
  es: new Set('el la los las de del en y que con para por un una es su se al como más o nuestro sobre'.split(' ')),
  en: new Set('the of and to in for with a an is are you your we our on as be will or at this that'.split(' ')),
};

/** Cuenta palabras frecuentes de cada idioma. Las ofertas en español suelen traer términos en inglés, que no cuentan. */
export function detectLanguage(text: string): Language {
  const { es, en } = countCommonWords(text);
  return en > es ? 'en' : 'es';
}

/** `detectLanguage` elige siempre uno. Esto es para lo que en otro idioma se leería mal, como «10/11». */
export function isClearlySpanish(text: string): boolean {
  const { es, en } = countCommonWords(text);
  return es >= 3 && es >= 2 * en;
}

function countCommonWords(text: string): Record<Language, number> {
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
  const count = (language: Language) => words.filter((word) => COMMON_WORDS[language].has(word)).length;
  return { es: count('es'), en: count('en') };
}
