// Regla propuesta de «sin capa de texto». Los umbrales salen de medir los archivos de `make_layers.py`.
export const RULE = { minChars: 100, imageShare: 0.5, minPaths: 200, maxBroken: 0.1, minWordlike: 0.8, minCommon: 0.04, commonFrom: 80 };

const COMMON = new Set(
  'de la el en y a los las del con para por que un una al se su the of and to in for with on at by from is as or'.split(' '),
);

export function readability(text) {
  const chars = [...text.replace(/\s/g, '')];
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
  const long = words.filter((word) => word.length > 3);
  const share = (part, all) => (all.length ? part.length / all.length : 0);
  const plain = (word) => word.normalize('NFD').replace(/\p{M}/gu, '');
  return {
    chars: chars.length,
    words: words.length,
    // Reemplazo, uso privado, control y sin asignar: lo que queda cuando falta el mapa de la fuente.
    broken: share(chars.filter((c) => /[\uFFFD\p{Co}\p{Cc}\p{Cn}]/u.test(c)), chars),
    // Artículos y preposiciones de los dos idiomas de la app.
    common: share(words.filter((word) => COMMON.has(word)), words),
    // Palabras de más de tres letras con alguna vocal y sin cinco consonantes seguidas.
    wordlike: share(long.filter((word) => /[aeiou]/.test(plain(word)) && !/[^aeiouy]{5}/.test(plain(word))), long),
  };
}

export function classify(pages, rule = RULE) {
  const read = pages.map((page, index) => ({ ...page, ...readability(page.text), number: index + 1 }));
  const withoutText = read.filter(({ chars, image, paths }) => chars < rule.minChars && (image >= rule.imageShare || paths >= rule.minPaths));
  const all = readability(pages.map(({ text }) => text).join('\n'));
  if (all.chars < 30 || (withoutText.length && read.every((page) => withoutText.includes(page) || page.chars < rule.minChars)))
    return { result: 'no_text_layer' };
  if (isUnreadable(all, rule)) return { result: 'unreadable_text' };
  if (withoutText.length) return { result: 'pages_without_text', pages: withoutText.map(({ number }) => number) };
  return { result: 'ok' };
}

export function isUnreadable({ words, broken, common, wordlike }, rule = RULE) {
  return broken > rule.maxBroken || wordlike < rule.minWordlike || (words >= rule.commonFrom && common < rule.minCommon);
}
