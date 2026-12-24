/** Para comparar textos sin que importen mayúsculas, tildes, espacios ni la forma de comillas y guiones. */
export function comparable(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/\p{M}|[\u200B-\u200D\u2060\uFEFF\u00AD]/gu, '')
    .replace(/[‘’‛`´]/g, "'")
    .replace(/[“”«»„]/g, '"')
    .replace(/[‐‑‒–—―−]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export interface Literal {
  /** Lo que hay antes y después del fragmento, ya comparable. */
  before: string;
  after: string;
}

/** Busca un fragmento copiado de un texto, sin cortar palabras ni números. `null` si el texto no lo dice. */
export function findLiteral(text: string, fragment: string): Literal | null {
  const haystack = comparable(text);
  const needle = comparable(fragment);
  if (needle === '') return null;
  for (let start = haystack.indexOf(needle); start !== -1; start = haystack.indexOf(needle, start + 1)) {
    const before = haystack.slice(0, start);
    const after = haystack.slice(start + needle.length);
    const cutsStart = /[\p{L}\p{N}]$/u.test(before) && /^[\p{L}\p{N}]/u.test(needle);
    const cutsEnd = /^[\p{L}\p{N}]/u.test(after) && /[\p{L}\p{N}]$/u.test(needle);
    if (!cutsStart && !cutsEnd) return { before, after };
  }
  return null;
}
