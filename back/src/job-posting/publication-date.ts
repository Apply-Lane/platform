import { oneLine, toComparable, type Literal } from './literal.js';

export interface PublicationDate {
  /** `YYYY-MM-DD`. */
  date: string;
  /** Es relativa, le falta el año, tiene el mes en números o nada dice que sea la de publicación: hay que revisarla. */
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
const ORDINAL = '(?:st|nd|rd|th|ro|\\.?[oº°])?';
/** El año de una fecha con el mes escrito: «de 2026», «, 2026», «-26». */
const YEAR = '(?:(?:, ?| |,? (?:del?|of) )(\\d{4})|[-/](\\d{4}|\\d{2}))';
const WEEKDAY =
  '(?:lun(?:es)?|mar(?:tes)?|mie(?:rcoles)?|jue(?:ves)?|vie(?:rnes)?|sab(?:ado)?|dom(?:ingo)?|(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?)';

const RELATIVE = [
  new RegExp(
    `\\bhace (?:aprox(?:imadamente|\\.)? |unos |unas )?(mas de )?${AMOUNT}(\\+)? ?${UNIT}\\b(?: atras\\b)?`,
    'g',
  ),
  new RegExp(`(\\bmas de |\\bmore than |\\bover )?\\b${AMOUNT}(\\+)? ?${UNIT} (?:ago|atras)\\b`, 'g'),
];
const NAMED_DAYS: [RegExp, number][] = [
  [/\b(?:anteayer|antes de ayer|antier|(?:the )?day before yesterday)\b/g, 2],
  [/\b(?:ayer|yesterday)\b/g, 1],
  [/\b(?:hoy|today)\b/g, 0],
];
/** «mar. 1 de diciembre» es martes, no marzo. */
const WEEKDAY_BEFORE = new RegExp(
  `\\b${WEEKDAY}\\b\\.?(?=,? \\d{1,2}(?:${ORDINAL}(?: de| of)?[ \\-/]${MONTH}(?![\\p{L}\\d])|[-/.]\\d))`,
  'gu',
);
const CLOCK_TIME =
  /\b(?:a las \d{1,2}(?:[:.]\d{2})?(?: ?hs?\b)?|\d{1,2}(?::\d{2}){1,2}|\d{1,2}\.\d{2} ?(?:hs?|hrs|[ap]\.? ?m)\b)/g;
const ISO =
  /\b(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?!\d)(?:[t ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:z|[+-]\d{2}:?\d{2})?(?![\p{L}\d]))?/gu;
const DAY_MONTH = new RegExp(`\\b(\\d{1,2})${ORDINAL}(?: de| of)?[ \\-/]${MONTH}${YEAR}?(?![\\p{L}\\d])`, 'gu');
const MONTH_DAY = new RegExp(`\\b${MONTH}[ \\-/](\\d{1,2})${ORDINAL}${YEAR}?(?![\\p{L}\\d])`, 'gu');
const NUMERIC = /\b(\d{1,2})(?:\/(\d{1,2})|[-.](\d{1,2})(?=[-.]\d))(?:[-/.](\d{4}|\d{2}))?(?![\d/])/g;

/** Una parte de la fecha que ningún formato leyó: leer solo el resto daría otra fecha. `_` es lo ya leído. */
const UNREAD = [
  new RegExp(`${DURATION}(?:,| y| and)? ?_|_(?:,| y| and)? ?${DURATION}`),
  new RegExp(`[\\d_] ?(?:de |of )?\\b(?:${MONTHS.join('|')})\\b|\\b(?:${MONTHS.join('|')})\\b\\.? ?[\\d_]`),
  /\b(?:19|20)\d\d\b|\d[-/.]\d|_[-/]\d|\d[-/]_/,
  /\b\d{1,2} ?(?:-|a|al|to|y|and|&)(?: el| the)? ?_|_ ?(?:-|a|al|to|y|and|&) ?\d/,
  /\b(?:antes(?: del?)?|before|casi|almost|nearly|menos de|less than|under) _|_ (?:y |and )?(?:a )?(?:media|medio|half)\b/,
];
/** «December 5 2000 employees»: no se sabe si es el año. */
const MAYBE_YEAR = /(?<!\b(?:del?|of))[ ,]\d{4}$/;
const NOUN_AFTER = /^ (?!(?:a|at|by|en|in|on|por|via)\b)\p{L}/u;

/** Separan un dato de otro: quedan como `¶` entre líneas y como `|` en la misma línea. */
const LINE_BREAK = /[\n\v\f\r\u2028\u2029¶]/g;
const SEPARATOR = /[\t·•∙●>»›→]/g;
const ABBREVIATION = `(?:${MONTHS.join('|')}|${WEEKDAY})`;
/** El fin de una oración, no el punto de «5 dic. 2026» ni el de «aprox. 2 semanas». */
const SENTENCE_END = new RegExp(`(?<!\\b${ABBREVIATION}(?=\\. (?:\\d|del? |of )))(?<!\\baprox)[.;!?](?= )`, 'g');

const PUBLISHED =
  '(?:publicad[oa]s?|posted|published)(?: desde| since)?|publicacion|publicamos|publico|dateposted|posting date';
/** Lo que dice que la fecha es otra: de cierre, de inicio, de fundación o de una actualización. */
const OTHER_DATE = [
  're-? ?(?:posted|published|publicad[oa])|repost|updated?|actualizad[oa]|actualizacion|renovad[oa]|bumped|refreshed',
  'modificad[oa]|modificacion|modified|editad[oa]|edited',
  'cierr[ae]n?|cierre|cerr(?:amos|ad[oa]s?)|venc[ei]n?|vencimiento|finaliza(?:cion)?|limite|deadline|clos(?:es?|ed|ing)|expir[ey]s?|expires?|expira|due|ends|end date',
  'valid(?: ?through| until)?|valid[oa]|vigente|vigencia|postulaciones abiertas',
  'inici[oa]|comienz[oa]|comenzamos|empiez[ao]|empezamos|arranc(?:a|amos)|ingreso|incorporacion|starts?(?!-up)|starting|begins?|joined',
  'fundad[oa]|fundacion|fundamos|founded|established|nacimos|cread[oa]',
].join('|');
const label = (words: string) => `(?<![\\p{L}\\p{N}])(?:${words})(?![\\p{L}\\p{N}])`;
const OTHER_LABEL = new RegExp(label(OTHER_DATE), 'u');
/** Entre una etiqueta y su fecha: «el día viernes», «: », «on the». */
const CONNECTORS = `(?:[\\s:,"'()\\-]|${label(`el|la|las|los|del?|dia|fecha|on|at|of|the|day|date|${WEEKDAY}\\.?`)})*$`;
const ONLY_CONNECTORS = new RegExp(`^${CONNECTORS}`, 'u');
const PUBLISHED_BEFORE = new RegExp(`${label(PUBLISHED)}${CONNECTORS}`, 'u');
/** Palabras que cambian de qué es la fecha solo si están pegadas a ella: «trabajo desde casa» no dice nada. */
const OTHER_BEFORE = new RegExp(
  `(?<!${label('publicad[oa]s?|posted|published')} )${label('al|antes|before|desde|since|from|a partir|hasta|until|through|by')}${CONNECTORS}`,
  'u',
);
/** «Fecha de cierre», solo: la fecha está en la línea o en la columna de al lado. */
const LABEL_WORDS = new RegExp(
  label(
    `${OTHER_DATE}|${PUBLISHED}|el|la|del?|dia|fecha|on|of|the|date|day|para|to|postular(?:se)?|postulacion(?:es)?|apply|applications?|busqueda|aviso|oferta|job|estimad[oa]|estimated`,
  ),
  'gu',
);
/** «Publicada el 5/12 - Cierra el 15/1»: el guion separa si lo que sigue tiene su propia fecha. */
const DASH_BEFORE_LABEL = new RegExp(` - (?=${label(`${OTHER_DATE}|${PUBLISHED}`)}[^|¶]*\\d)`, 'gu');

/** Años de la fecha de una oferta que alguien puede estar cargando hoy. */
const MAX_AGE_YEARS = 2;

interface Found {
  reading: Reading | null;
  start: number;
  end: number;
}

/**
 * El LLM dice en qué fragmento está la fecha y la cuenta se hace acá: así una fecha que la oferta no dice no puede
 * aparecer. De la oferta se mira el tramo que tiene la fecha, no solo lo que copió el modelo, que puede venir
 * recortado. Con dudas (dos fechas, un orden que no se sabe, una parte sin leer) devuelve `null`.
 */
export function readPublicationDate(quote: Literal, context: Context): PublicationDate | null {
  const comparable = toComparable(quote.around.replace(LINE_BREAK, '¶').replace(SEPARATOR, '|'));
  const value = comparable.value.replace(SENTENCE_END, '|').replace(DASH_BEFORE_LABEL, ' | ');
  const { found, rest } = findDates(value, context);

  const source = ({ start, end }: Found) => comparable.source(start, end);
  const quoted = found.filter((each) => source(each).start < quote.end && source(each).end > quote.start);
  const segments = [...new Set(quoted.map(({ start }) => segmentStart(rest, start)))]
    .map((start) => {
      const end = start + rest.slice(start).search(/[|¶]|$/);
      const dates = found.filter((each) => each.start >= start && each.end <= end).sort((a, b) => a.start - b.start);
      const labelled = readLabel(
        rest.slice(0, start),
        rest.slice(start, dates[0].start),
        rest.slice(dates[0].end, end),
      );
      const isUnread =
        UNREAD.some((pattern) => pattern.test(rest.slice(start, end))) ||
        dates.some(
          (each) => MAYBE_YEAR.test(value.slice(each.start, each.end)) && NOUN_AFTER.test(value.slice(each.end)),
        );
      return { labelled, dates, isUnread };
    })
    .filter(({ labelled }) => labelled !== 'other');

  const published = segments.filter(({ labelled }) => labelled === 'published');
  const chosen = published.length > 0 ? published : segments;
  const dates = chosen.flatMap((segment) => segment.dates);
  const date = dates[0]?.reading?.date;
  if (!date || date > latest(context.today)) return null;
  if (chosen.some(({ isUnread }) => isUnread) || dates.some(({ reading }) => reading?.date !== date)) return null;
  return {
    date,
    estimated: published.length === 0 || dates.every(({ reading }) => reading?.estimated),
    source: oneLine(source(dates[0]).text),
  };
}

/** Las fechas que dice un texto, y el texto con ellas tapadas con `_`, sin mover lo demás. */
function findDates(value: string, { today, dayFirst }: Context): { found: Found[]; rest: string } {
  let rest = value;
  const found: Found[] = [];
  /** Tapa lo que ya leyó, para que otro formato no lo lea distinto. */
  const read = (pattern: RegExp, toReading: (match: (string | undefined)[]) => Reading | null) => {
    rest = rest.replace(pattern, (match: string, ...groups: unknown[]) => {
      const start = groups.find((group) => typeof group === 'number') as number;
      found.push({ reading: toReading(groups as (string | undefined)[]), start, end: start + match.length });
      return '_'.repeat(match.length);
    });
  };
  const hide = (pattern: RegExp) => (rest = rest.replace(pattern, (match) => ' '.repeat(match.length)));

  for (const pattern of RELATIVE) {
    read(pattern, ([atLeast, amount, plus, unit]) =>
      atLeast || plus ? null : { date: ago(today, toNumber(amount!), unit!), estimated: true },
    );
  }
  for (const [pattern, days] of NAMED_DAYS) read(pattern, () => ({ date: addDays(today, -days), estimated: true }));
  read(ISO, ([year, month, day]) => absolute(today, day!, Number(month), year));
  hide(CLOCK_TIME);
  hide(WEEKDAY_BEFORE);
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
  return { found, rest };
}

/** Qué dice un tramo de su fecha. Si a las listas les falta una palabra, queda en `null` y la fecha es para revisar. */
function readLabel(above: string, beforeDate: string, afterDate: string): 'published' | 'other' | null {
  const before = ONLY_CONNECTORS.test(beforeDate) ? `${labelAbove(above)} ${beforeDate}` : beforeDate;
  if (OTHER_LABEL.test(before) || OTHER_LABEL.test(afterDate) || OTHER_BEFORE.test(before)) return 'other';
  return PUBLISHED_BEFORE.test(before) ? 'published' : null;
}

const segmentStart = (text: string, at: number) => Math.max(text.lastIndexOf('|', at), text.lastIndexOf('¶', at)) + 1;

/** El tramo anterior, si es la etiqueta de este: «Fecha límite», «Publicada el:». */
function labelAbove(above: string): string {
  const lines = above.split('¶');
  const line = lines.findLast((each) => /[^\s|]/.test(each)) ?? '';
  const cells = line.split('|').filter((cell) => cell.trim() !== '');
  const last = cells.at(-1)?.trim() ?? '';
  const isLabel = last.endsWith(':') || /^[\s:,"'()-]*$/.test(last.replace(LABEL_WORDS, ''));
  if (!isLabel) return '';
  // En los títulos de una tabla no se sabe cuál es el de esta fecha.
  if (line !== lines.at(-1) && cells.length > 1) return OTHER_LABEL.test(line) ? line : '';
  return last;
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
