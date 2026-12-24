import { oneLine, toComparable, type Literal } from './literal.js';

export interface PublicationDate {
  /** `YYYY-MM-DD`. */
  date: string;
  /** Salió de una fecha relativa, sin año o con el mes en números: el usuario la tiene que revisar. */
  estimated: boolean;
  /** Lo que se leyó como fecha, tal como está en la oferta. */
  source: string;
}

interface Context {
  /** El día en que se carga la oferta, en la zona horaria del usuario. */
  today: string;
  /** En «10/11» va primero el día. Sin saberlo, no se lee. */
  dayFirst: boolean;
}

type Reading = Pick<PublicationDate, 'date' | 'estimated'>;

const MONTHS = [
  'ene(?:ro)?|jan(?:uary)?',
  'feb(?:rero|ruary)?',
  'mar(?:zo|ch)?',
  'abr(?:il)?|apr(?:il)?',
  'mayo?',
  'june?|jun(?:io)?',
  'july?|jul(?:io)?',
  'ago(?:sto)?|aug(?:ust)?',
  'sep(?:t|tiembre|tember)?|set(?:iembre)?',
  'oct(?:ubre|ober)?',
  'nov(?:iembre|ember)?',
  'dic(?:iembre)?|dec(?:ember)?',
];
const MONTH = `(${MONTHS.join('|')})\\.?`;
const NUMBER_WORDS = [
  ['un', 'una', 'a', 'an', 'one'],
  ['dos', 'two'],
  ['tres', 'three'],
  ['cuatro', 'four'],
  ['cinco', 'five'],
  ['seis', 'six'],
  ['siete', 'seven'],
  ['ocho', 'eight'],
  ['nueve', 'nine'],
  ['diez', 'ten'],
];
const AMOUNT = `(\\d{1,3}|${NUMBER_WORDS.flat().join('|')})`;
const UNIT =
  '(minutos?|minutes?|mins?|horas?|hours?|h|dias?|days?|d|semanas?|weeks?|w|meses|mes|months?|mo|anos?|years?|y)';
const DURATION = `\\b${AMOUNT} ?${UNIT}\\b`;
const ORDINAL = '(?:st|nd|rd|th|[oº°])?';
/** El año de una fecha con el mes escrito: «de 2026», «, 2026», «-26». */
const YEAR = '(?:(?:,? (?:del? |of )?)(\\d{4})|[-/](\\d{4}|\\d{2}))';

const RELATIVE = [
  new RegExp(`\\bhace (mas de )?${AMOUNT}(\\+)? ?${UNIT}\\b`, 'g'),
  new RegExp(`(\\bmore than |\\bover )?\\b${AMOUNT}(\\+)? ?${UNIT} ago\\b`, 'g'),
];
const NAMED_DAYS: [RegExp, number][] = [
  [/\b(?:anteayer|antes de ayer|antier|(?:the )?day before yesterday)\b/g, 2],
  [/\b(?:ayer|yesterday)\b/g, 1],
  [/\b(?:hoy|today)\b/g, 0],
];
const ISO = /\b(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?!\d)/g;
const DAY_MONTH = new RegExp(`\\b(\\d{1,2})${ORDINAL}(?: de| of)?[ \\-/]${MONTH}${YEAR}?(?![\\p{L}\\d])`, 'gu');
const MONTH_DAY = new RegExp(`\\b${MONTH}[ \\-/](\\d{1,2})${ORDINAL}${YEAR}?(?![\\p{L}\\d])`, 'gu');
const NUMERIC = /\b(\d{1,2})(?:\/(\d{1,2})|[-.](\d{1,2})(?=[-.]\d))(?:[-/.](\d{4}|\d{2}))?(?![\d/])/g;

/** Una parte de la fecha que ningún formato leyó: leer solo el resto daría otra fecha. */
const UNREAD = [
  new RegExp(DURATION),
  new RegExp(`\\b(?:${MONTHS.join('|')})\\b`),
  /\b(?:19|20)\d\d\b|\d[-/.]\d|_[-/]\d|\d[-/]_/,
  /\b(?:antes|before|media|medio|half|casi|almost|nearly|menos|less|under)\b/,
];
/** Lo mismo, justo antes del fragmento que copió el modelo. */
const UNREAD_BEFORE = new RegExp(
  `(?:${DURATION}(?:,| y| and)?|\\d[-/.]|\\b(?:mas de|more than|over|menos de|less than|under|casi|almost|nearly|antes de|before)) ?$`,
);
const ENDS_WITHOUT_YEAR = new RegExp(
  `(?:\\b\\d{1,2}${ORDINAL}(?: de| of)?[ \\-/]${MONTH}|\\b${MONTH}[ \\-/]\\d{1,2}${ORDINAL}|(?<!\\d[-/.])\\b\\d{1,2}[-/.]\\d{1,2})$`,
);
const YEAR_AFTER = /^(?:, ?(?:del? )?|(?:del?|of) |[-/.])\d{4}\b|^[-/.]\d{2}(?!\d)/;

const PUBLISHED = 'publicad[oa]|publicacion|publicamos|publico|posted|published|dateposted';
/** Lo que dice que la fecha es otra: de cierre, de inicio, de fundación o de una actualización. */
const OTHER_DATE = [
  're-? ?(?:posted|published|publicad[oa])|repost|updated?|actualizad[oa]|actualizacion|modificad[oa]|renovad[oa]|bumped',
  'cierr[ae]n?|cierre|cerramos|venc[ei]n?|vencimiento|finaliza|hasta|limite|deadline|clos(?:es?|ing)|expir[ey]s?|expires?|expira|until|due|(?:apply|applications?|submit|send)[^|_.]* by|ends|end date',
  'inici[oa]|comienz[oa]|empiez[ao]|empezamos|ingreso|incorporacion|starts?|starting|start date|begins?|joined',
  'fundad[oa]|fundacion|fundamos|founded|established|since|desde|nacimos|cread[oa]',
].join('|');
const LABEL = new RegExp(`(?<![\\p{L}\\p{N}])(?:(?<other>${OTHER_DATE})|${PUBLISHED})(?![\\p{L}\\p{N}])`, 'gu');

/** Años de la fecha de una oferta que alguien puede estar cargando hoy. */
const MAX_AGE_YEARS = 2;

/**
 * El LLM dice en qué fragmento está la fecha y la cuenta se hace acá: así una fecha que la oferta no dice no puede
 * aparecer. Con dudas (dos fechas, un orden que no se sabe, una parte sin leer) devuelve `null`.
 */
export function readPublicationDate(quote: Literal, { today, dayFirst }: Context): PublicationDate | null {
  const before = toComparable(quote.before).value;
  const after = toComparable(quote.after).value.trimStart();
  // Lo que está en otra línea es otro dato.
  let original = quote.text.replace(/\s*[\r\n]+\s*/g, ' | ');
  if (ENDS_WITHOUT_YEAR.test(toComparable(original).value)) {
    const [year] = YEAR_AFTER.exec(after) ?? [''];
    // «December 5 2025 employees»: no se sabe si es el año.
    if (year === '' && /^(?:19|20)\d\d\b/.test(after)) return null;
    original += /^[a-z]/.test(year) ? ` ${year}` : year;
  }

  const comparable = toComparable(original);
  let rest = comparable.value;
  const found: { reading: Reading | null; start: number; end: number }[] = [];
  /** Tapa lo que ya leyó, sin mover lo demás, para que otro formato no lo lea distinto. */
  const read = (pattern: RegExp, toReading: (match: (string | undefined)[]) => Reading | null) => {
    rest = rest.replace(pattern, (match: string, ...groups: unknown[]) => {
      const start = groups.find((group) => typeof group === 'number') as number;
      found.push({ reading: toReading(groups as (string | undefined)[]), start, end: start + match.length });
      return '_'.repeat(match.length);
    });
  };

  for (const pattern of RELATIVE) {
    read(pattern, ([atLeast, amount, plus, unit]) =>
      atLeast || plus ? null : { date: ago(today, toNumber(amount!), unit!), estimated: true },
    );
  }
  for (const [pattern, days] of NAMED_DAYS) read(pattern, () => ({ date: addDays(today, -days), estimated: true }));
  read(ISO, ([year, month, day]) => absolute(today, day!, Number(month), year));
  read(DAY_MONTH, ([day, month, year, shortYear]) => absolute(today, day!, monthNumber(month!), year ?? shortYear));
  read(MONTH_DAY, ([month, day, year, shortYear]) => absolute(today, day!, monthNumber(month!), year ?? shortYear));
  read(NUMERIC, ([first, slashed, dashed, year]) => {
    const second = (slashed ?? dashed)!;
    const [a, b] = [Number(first), Number(second)];
    if (a > 12 || a === b) return absolute(today, first!, b, year);
    if (b > 12) return absolute(today, second, a, year);
    if (!dayFirst) return null;
    const reading = absolute(today, first!, b, year);
    return reading && { ...reading, estimated: true };
  });

  const [first] = found;
  if (!first?.reading) return null;
  const line = rest.slice(rest.lastIndexOf('|', first.start) + 1).split('|', 1)[0];
  if (UNREAD.some((pattern) => pattern.test(line))) return null;
  const { date } = first.reading;
  if (found.some(({ reading }) => reading?.date !== date)) return null;
  if (first.start === 0 && UNREAD_BEFORE.test(before)) return null;
  if (isOtherDate(`${before}${before.endsWith('-') ? '' : ' '}${rest.slice(0, first.start)}`, rest.slice(first.end))) {
    return null;
  }
  if (date > latest(today)) return null;
  return {
    date,
    estimated: found.every(({ reading }) => reading?.estimated),
    source: oneLine(comparable.source(first.start, first.end).text),
  };
}

/** Manda lo último que se dijo antes de la fecha: «Cierra el 15/1. Publicada el 1/12» es de publicación. */
function isOtherDate(before: string, after: string): boolean {
  const labels = (text: string) => [...text.matchAll(LABEL)].map(({ groups }) => groups?.other !== undefined);
  return labels(before).at(-1) === true || labels(after).includes(true);
}

/** La página puede estar en una zona horaria donde ya es mañana. */
const latest = (today: string) => addDays(today, 1);

const toNumber = (amount: string) => Number(amount) || NUMBER_WORDS.findIndex((words) => words.includes(amount)) + 1;

const monthNumber = (name: string) => MONTHS.findIndex((month) => new RegExp(`^(?:${month})$`).test(name)) + 1;

function absolute(today: string, day: string, month: number, year: string | undefined): Reading | null {
  const thisYear = Number(today.slice(0, 4));
  if (year !== undefined) {
    const fullYear = Number(year.length === 2 ? `20${year}` : year);
    if (fullYear < thisYear - MAX_AGE_YEARS) return null;
    const date = calendarDate(fullYear, month, Number(day));
    return date === null ? null : { date, estimated: false };
  }
  const date = calendarDate(thisYear, month, Number(day));
  if (date !== null && date <= latest(today)) return { date, estimated: true };
  const lastYear = calendarDate(thisYear - 1, month, Number(day));
  return lastYear === null ? null : { date: lastYear, estimated: true };
}

function ago(today: string, amount: number, unit: string): string {
  if (/^(?:mes|mo)/.test(unit)) return addMonths(today, -amount);
  if (/^[ay]/.test(unit)) return addMonths(today, -12 * amount);
  if (/^[sw]/.test(unit)) return addDays(today, -7 * amount);
  if (unit.startsWith('d')) return addDays(today, -amount);
  return addDays(today, -Math.floor(amount / (unit.startsWith('h') ? 24 : 24 * 60)));
}

/** Las cuentas van en UTC, donde todos los días duran 24 horas: son días del calendario, sin hora ni zona. */
function calendarDate(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? toText(date) : null;
}

function addDays(from: string, days: number): string {
  const date = new Date(`${from}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return toText(date);
}

function addMonths(from: string, months: number): string {
  const date = new Date(`${from}T00:00:00Z`);
  const day = date.getUTCDate();
  date.setUTCMonth(date.getUTCMonth() + months, 1);
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, lastDay));
  return toText(date);
}

const toText = (date: Date) => date.toISOString().slice(0, 10);
