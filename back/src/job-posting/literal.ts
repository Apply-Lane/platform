/** No se ven, pero parten una palabra o la muestran al revés. */
const INVISIBLE = /\uFEFF|(?!\s)[\p{Cf}\p{Cc}\p{Default_Ignorable_Code_Point}]/gu;
const LINE_BREAK = /[\n\v\f\r\u2028\u2029]/;

/** Un texto sin mayúsculas, tildes, marcas ni caracteres invisibles, y con una sola forma de comillas y guiones. */
export interface Comparable {
  value: string;
  /** Lo que decía el texto original entre dos posiciones de `value`. */
  source: (start: number, end: number) => { start: number; end: number; text: string };
}

export function toComparable(original: string): Comparable {
  const text = original.normalize('NFC');
  let value = '';
  let offset = 0;
  const origin: { start: number; end: number }[] = [];
  for (const char of text) {
    const position = { start: offset, end: offset + char.length };
    offset = position.end;
    const plain = simplify(char);
    if (plain === ' ' && (value === '' || value.endsWith(' '))) continue;
    for (let unit = 0; unit < plain.length; unit++) origin.push(position);
    value += plain;
  }
  return {
    value,
    source(first, last) {
      const { start } = origin[first];
      const { end } = origin[last - 1];
      const [marks] = /^\p{M}*/u.exec(text.slice(end)) ?? [''];
      return { start, end: end + marks.length, text: text.slice(start, end + marks.length) };
    },
  };
}

function simplify(char: string): string {
  if (/[a-z0-9]/.test(char)) return char;
  if (/['‘’‛`´ʹʼ′]/.test(char)) return "'";
  if (/["“”«»„‟]/.test(char)) return '"';
  if (/[-‐‑‒–—―−]/.test(char)) return '-';
  if (/[™℠®©]/.test(char) || char.replace(INVISIBLE, '') === '') return '';
  if (/\s/.test(char)) return ' ';
  return char.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ');
}

/** Para mostrar en una línea: sin saltos ni caracteres invisibles. */
export const oneLine = (text: string) => text.replace(INVISIBLE, '').replace(/\s+/g, ' ').trim();

export interface Literal {
  /** El fragmento tal como está en el texto. */
  text: string;
  /** Lo que hay antes y después en la misma línea. */
  before: string;
  after: string;
}

/** Los lugares donde un texto dice un fragmento, sin cortar palabras ni números. */
export function findLiterals(original: string, fragment: string): Literal[] {
  const haystack = toComparable(original);
  const needle = toComparable(fragment).value.trim();
  if (needle === '') return [];
  const text = original.normalize('NFC');
  const found: Literal[] = [];
  const { value } = haystack;
  for (let start = value.indexOf(needle); start !== -1; start = value.indexOf(needle, start + 1)) {
    const end = start + needle.length;
    const cutsStart = /[\p{L}\p{N}]$/u.test(value.slice(0, start)) && /^[\p{L}\p{N}]/u.test(needle);
    const cutsEnd = /^[\p{L}\p{N}]/u.test(value.slice(end)) && /[\p{L}\p{N}]$/u.test(needle);
    if (cutsStart || cutsEnd) continue;
    const source = haystack.source(start, end);
    found.push({
      text: source.text,
      before: text.slice(0, source.start).split(LINE_BREAK).at(-1) ?? '',
      after: text.slice(source.end).split(LINE_BREAK, 1)[0],
    });
  }
  return found;
}
