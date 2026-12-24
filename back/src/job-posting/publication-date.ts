import type { Language } from '../language/index.js';
import { comparable } from './literal.js';

export interface PublicationDate {
  /** `YYYY-MM-DD`. */
  date: string;
  /** Salió de una fecha relativa, sin año o con el mes en números: el usuario la tiene que revisar. */
  estimated: boolean;
}

interface Context {
  /** El día en que se carga la oferta, en la zona horaria del usuario. */
  today: string;
  /** El idioma de la oferta: decide si en «10/11» va primero el día. */
  language: Language;
}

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

const RELATIVE = [
  new RegExp(`\\bhace (mas de )?${AMOUNT}(\\+)? ?${UNIT}\\b`, 'g'),
  new RegExp(`(\\bmore than |\\bover )?\\b${AMOUNT}(\\+)? ?${UNIT} ago\\b`, 'g'),
];
const NAMED_DAY = /\b(hoy|today|ayer|yesterday|anteayer)\b/g;
const NAMED_DAYS_AGO: Record<string, number> = { hoy: 0, today: 0, ayer: 1, yesterday: 1, anteayer: 2 };
const ISO = /\b(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?!\d)/g;
const DAY_MONTH = new RegExp(
  `\\b(\\d{1,2})(?:st|nd|rd|th|[oº])?(?: de| of)? ${MONTH}(?:,? (?:de |del )?(\\d{4}))?\\b`,
  'g',
);
const MONTH_DAY = new RegExp(`\\b${MONTH} (\\d{1,2})(?:st|nd|rd|th)?(?:,? (\\d{4}))?\\b`, 'g');
const NUMERIC = /\b(\d{1,2})(?:\/(\d{1,2})|[-.](\d{1,2})(?=[-.]\d))(?:[-/.](\d{4}|\d{2}))?(?![\d/])/g;

/**
 * El LLM dice en qué fragmento está la fecha y la cuenta se hace acá: así una fecha que la oferta no dice no puede
 * aparecer. Con dudas (dos fechas, un orden que no se sabe, «más de 30 días») devuelve `null`.
 */
export function readPublicationDate(fragment: string, { today, language }: Context): PublicationDate | null {
  let text = comparable(fragment);
  const found: (PublicationDate | null)[] = [];

  /** Saca del texto lo que ya leyó, para que otro formato no lo lea distinto. */
  const read = (pattern: RegExp, toDate: (match: string[]) => PublicationDate | null) => {
    text = text.replace(pattern, (...match: string[]) => {
      found.push(toDate(match));
      return ' | ';
    });
  };

  for (const pattern of RELATIVE) {
    read(pattern, ([, atLeast, amount, plus, unit]) =>
      atLeast || plus ? null : { date: ago(today, toNumber(amount), unit), estimated: true },
    );
  }
  read(NAMED_DAY, ([, day]) => ({ date: addDays(today, -NAMED_DAYS_AGO[day]), estimated: true }));
  read(ISO, ([, year, month, day]) => absolute(today, day, Number(month), year));
  read(DAY_MONTH, ([, day, month, year]) => absolute(today, day, monthNumber(month), year));
  read(MONTH_DAY, ([, month, day, year]) => absolute(today, day, monthNumber(month), year));
  read(NUMERIC, ([, first, slashed, dashed, year]) => {
    const second = slashed ?? dashed;
    const [a, b] = [Number(first), Number(second)];
    const fullYear = year?.length === 2 ? `20${year}` : year;
    if (a > 12 || a === b) return absolute(today, first, b, fullYear);
    if (b > 12) return absolute(today, second, a, fullYear);
    if (language !== 'es') return null;
    const date = absolute(today, first, b, fullYear);
    return date && { ...date, estimated: true };
  });

  const [first] = found;
  if (!first || found.some((other) => other?.date !== first.date)) return null;
  // La página puede estar en una zona horaria donde ya es mañana.
  if (first.date > addDays(today, 1)) return null;
  return { date: first.date, estimated: found.every((date) => date?.estimated) };
}

const toNumber = (amount: string) => Number(amount) || NUMBER_WORDS.findIndex((words) => words.includes(amount)) + 1;

const monthNumber = (name: string) => MONTHS.findIndex((month) => new RegExp(`^(?:${month})$`).test(name)) + 1;

function absolute(today: string, day: string, month: number, year: string | undefined): PublicationDate | null {
  if (year !== undefined) {
    const date = calendarDate(Number(year), month, Number(day));
    return date === null ? null : { date, estimated: false };
  }
  const thisYear = Number(today.slice(0, 4));
  const date = calendarDate(thisYear, month, Number(day));
  if (date !== null && date <= today) return { date, estimated: true };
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
