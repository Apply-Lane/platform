/** No se ven, pero parten una palabra o la muestran al revés. */
const INVISIBLE = /\uFEFF|(?!\s)[\p{Cf}\p{Cc}\p{Default_Ignorable_Code_Point}]/gu;

/** Un texto sin mayúsculas, tildes, marcas ni caracteres invisibles, y con una sola forma de comillas y guiones. */
export interface Comparable {
  value: string;
  /** Lo que decía el texto original entre dos posiciones de `value`. */
  source: (start: number, end: number) => { start: number; end: number; text: string };
}

/** Normalizar una letra con miles de tildes cuesta el cuadrado: ningún idioma usa más de unas pocas. */
const normalize = (original: string) => original.replace(/(\p{M}{10})\p{M}+/gu, '$1').normalize('NFC');

export function toComparable(original: string): Comparable {
  const text = normalize(original);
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
  /** El texto que lo rodea, con el fragmento entre `start` y `end`. */
  around: string;
  start: number;
  end: number;
}

/** Lo que se mira a cada lado de un fragmento: alcanza para su línea y la de arriba. */
const AROUND = 300;

/**
 * Los primeros `limit` lugares donde un texto dice un fragmento, sin cortar palabras ni números. El texto es de
 * terceros y esto corre sin pausas: cada lugar tiene que costar lo mismo, sin importar el largo del texto.
 */
export function findLiterals(original: string, fragment: string, limit: number): Literal[] {
  const haystack = toComparable(original);
  const needle = toComparable(fragment).value.trim();
  if (needle === '') return [];
  const text = normalize(original);
  const found: Literal[] = [];
  const { value } = haystack;
  const cuts = (at: number) => /^[\p{L}\p{N}]{2}$/u.test(value.slice(at - 1, at + 1));
  for (let at = value.indexOf(needle); at !== -1 && found.length < limit; at = value.indexOf(needle, at + 1)) {
    if (cuts(at) || cuts(at + needle.length)) continue;
    const source = haystack.source(at, at + needle.length);
    const from = Math.max(0, source.start - AROUND);
    found.push({
      text: source.text,
      around: text.slice(from, source.end + AROUND),
      start: source.start - from,
      end: source.end - from,
    });
  }
  return found;
}
