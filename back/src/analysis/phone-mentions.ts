/**
 * Un teléfono en medio de un texto se marca solo con una señal clara: `+` y código de país, el código de área entre
 * paréntesis, o una palabra como «Tel» al lado. Un número suelto puede ser un documento, un código postal o una fecha.
 */
export function mentionsPhone(text: string): boolean {
  const normalized = text.normalize('NFC');
  return SIGNS.some(({ pattern, minDigits }) =>
    [...normalized.matchAll(pattern)].some(({ 0: match, index, groups }) => {
      const number = groups!.number!;
      const digits = number.replace(/\D/g, '').length;
      return (
        digits >= minDigits &&
        digits <= MAX_DIGITS &&
        !DATES.test(number) &&
        !isAmount(number, normalized.slice(0, index), normalized.slice(index + match.length))
      );
    }),
  );
}

/** «+12.500.000.000 COP»: va de a miles, y la sigue una moneda. Sin moneda, un `+` con puntos y millones en cero. */
function isAmount(number: string, before: string, after: string): boolean {
  if (!THOUSANDS.test(number)) return false;
  return UNIT.test(after) || (MILLIONS.test(number) && !WORD_BEFORE.test(before));
}

const THOUSANDS = /^\+?\d{1,3}([.\s])\d{3}(?:\1\d{3})+$/;
const MILLIONS = /^\+[\d.]*\.000\.000$/;
const CURRENCIES =
  'ARS|AUD|BOB|BRL|CAD|CHF|CLP|CNY|COP|CRC|DOP|EUR|GBP|GTQ|HNL|INR|JPY|MXN|NIO|PAB|PEN|PYG|USD|UYU|VES';
/** Una moneda, o los usuarios activos por mes o por día. En el mismo renglón. */
const UNIT = new RegExp(String.raw`^[\p{Zs}\t]*(?:[\p{Sc}%]|U\$S|US\$|(?:MAU|DAU|${CURRENCIES})(?![\p{L}\d]))`, 'u');
/** E.164. */
const MAX_DIGITS = 15;
const YEAR = String.raw`(?:19\d|20[0-2])\d`;
const DATE = String.raw`(?:\d{1,2}[./-]){0,2}${YEAR}(?:[./-]\d{2}){0,2}`;
/** Una fecha o un rango: tiene tantos dígitos como un teléfono. */
const DATES = new RegExp(String.raw`^${DATE}(?:[\s–-]+${DATE})?$`);

const WORD = String.raw`(?i:tel(?:[eé]fono)?|cel(?:ular)?|m[oó]vil|phone|mobile|whatsapp)`;
const WORD_BEFORE = new RegExp(String.raw`(?<!\p{L})${WORD}[\s.:]*$`, 'u');
/** Un número no sigue en otro renglón. */
const GAP = String.raw`\p{Zs}\t`;
/** Un solo dígito seguido de un punto es de una versión o de los miles: «2.23.10», «1.000.000». */
const NUMBER = String.raw`(?<number>(?!\d\.)\d+(?:[${GAP}–-]{1,3}\d+|\.\d{2,})*)`;
/** El número termina ahí, y no es una cantidad: a esa la sigue lo que cuenta, «10000000 de usuarios». */
const END = String.raw`(?![${GAP}.–-]*\d)(?![${GAP}+]*(?!(?:y|e|o|and|or)\b)\p{Ll})`;

const SIGNS = [
  { pattern: String.raw`(?<![\p{L}\d+])(?<number>\+\d[\d${GAP}().–-]*\d)${END}`, minDigits: 11 },
  { pattern: String.raw`\((?!${YEAR}\))\d{2,5}\)[${GAP}–-]*${NUMBER}${END}`, minDigits: 6 },
  { pattern: String.raw`(?<!\p{L})${WORD}[\s.:]*${NUMBER}${END}`, minDigits: 7 },
  { pattern: String.raw`(?=\d)(?<![\d.–-]\s*)${NUMBER}\s*\(${WORD}\)`, minDigits: 7 },
].map(({ pattern, minDigits }) => ({ pattern: new RegExp(pattern, 'gu'), minDigits }));
