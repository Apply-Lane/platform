/**
 * Un teléfono en medio de un texto se marca solo con una señal clara: `+` y código de país, el código de área entre
 * paréntesis, o una palabra como «Tel» al lado. Un número suelto puede ser un documento, un código postal o una fecha.
 */
export function mentionsPhone(text: string): boolean {
  return SIGNS.some(({ pattern, minDigits }) =>
    [...text.normalize('NFC').matchAll(pattern)].some(({ groups }) => {
      const number = groups!.number!;
      const digits = number.replace(/\D/g, '').length;
      return digits >= minDigits && digits <= MAX_DIGITS && !DATES.test(number);
    }),
  );
}

/** E.164. */
const MAX_DIGITS = 15;
const YEAR = String.raw`(?:19\d|20[0-2])\d`;
const DATE = String.raw`(?:\d{1,2}[./-]){0,2}${YEAR}(?:[./-]\d{2}){0,2}`;
/** Una fecha o un rango: tiene tantos dígitos como un teléfono. */
const DATES = new RegExp(String.raw`^${DATE}(?:[\s–-]+${DATE})?$`);

const WORD = String.raw`(?i:tel(?:[eé]fono)?|cel(?:ular)?|m[oó]vil|phone|mobile|whatsapp)`;
/** Un solo dígito seguido de un punto es de una versión o de los miles: «2.23.10», «1.000.000». */
const NUMBER = String.raw`(?<number>(?!\d\.)\d+(?:[\s–-]{1,3}\d+|\.\d{2,})*)`;
/** El número termina ahí, y no es una cantidad: a esa la sigue lo que cuenta, «10000000 de usuarios». */
const END = String.raw`(?![\s.–-]*\d)(?![\s+]*(?!(?:y|e|o|and|or)\b)\p{Ll})`;

const SIGNS = [
  { pattern: String.raw`(?<![\p{L}\d+])(?<number>\+\d[\d\s().–-]*\d)${END}`, minDigits: 11 },
  { pattern: String.raw`\((?!${YEAR}\))\d{2,5}\)[\s–-]*${NUMBER}${END}`, minDigits: 6 },
  { pattern: String.raw`(?<!\p{L})${WORD}[\s.:]*${NUMBER}${END}`, minDigits: 7 },
  { pattern: String.raw`(?=\d)(?<![\d.–-]\s*)${NUMBER}\s*\(${WORD}\)`, minDigits: 7 },
].map(({ pattern, minDigits }) => ({ pattern: new RegExp(pattern, 'gu'), minDigits }));
