import type { CvContentDto } from '../cv/index.js';
import type { ExperienceDto, GapDto } from './analysis-result.dto.js';
import { locate } from './cv-location.js';
import { hasMonth, isInverted, isPlausible, visibleJobs } from './jobs.js';
import { formatMonth, toMonth, type Month, type Period } from './months.js';

/** Una brecha es de más de estos meses sin ningún puesto (alcance §5.3). */
const LONGEST_UNNOTICED_GAP = 6;

type Dates = CvContentDto['experience'][number]['dates'];

/**
 * Los meses en los que hubo algún puesto, contando el primero y el último de cada uno. Suman solo los puestos con mes y
 * año en las dos fechas: los demás se informan aparte, para no decir más experiencia que la que se puede comprobar.
 */
export function experienceOf(content: CvContentDto, today: string): ExperienceDto {
  const periods = visibleJobs(content).map(({ job }) => exactPeriod(job.dates, today));
  const known = periods.filter((period) => period !== null);
  const worked = new Set(known.flatMap(monthsOf));
  return { months: worked.size, uncountedJobs: periods.length - known.length };
}

/** Los huecos entre un puesto y el siguiente, y desde el último hasta hoy. */
export function gapsOf(content: CvContentDto, today: string): GapDto[] {
  const thisMonth = toMonth(today);
  const jobs = possiblePeriods(content, today)
    .filter(({ from }) => from <= thisMonth)
    .sort((a, b) => a.from - b.from);
  const gaps: GapDto[] = [];
  let last = jobs[0];
  if (!last) return gaps;
  for (const next of [...jobs.slice(1), { from: thisMonth + 1, to: thisMonth + 1, path: null }]) {
    const months = next.from - last.to - 1;
    if (months > LONGEST_UNNOTICED_GAP) {
      gaps.push({
        from: formatMonth(last.to + 1),
        to: formatMonth(next.from - 1),
        months,
        untilToday: next.path === null,
        ...locate(content, `${last.path}.dates.end`),
      });
    }
    if (next.path !== null && next.to > last.to) last = next;
  }
  return gaps;
}

function exactPeriod({ start, end, current }: Dates, today: string): Period | null {
  const isExact = (date: string | null): date is string => !!date && hasMonth(date) && isPlausible(date, today);
  if (!isExact(start)) return null;
  if (current) return { from: toMonth(start), to: toMonth(today) };
  if (!isExact(end) || isInverted(start, end)) return null;
  return { from: toMonth(start), to: Math.min(toMonth(end), toMonth(today)) };
}

function monthsOf({ from, to }: Period): Month[] {
  return Array.from({ length: Math.max(0, to - from + 1) }, (_, index) => from + index);
}

/**
 * Lo más que pudo durar cada puesto. Con una fecha incompleta o que falta no se sabe si hubo un hueco, y no se avisa de
 * uno que quizás no existe: el año solo vale entero, y sin fin llega hasta el puesto siguiente.
 */
function possiblePeriods(content: CvContentDto, today: string): (Period & { path: string })[] {
  const bounds = visibleJobs(content).map(({ job: { dates }, path }) => {
    const { start, end, current } = dates;
    const known = (date: string | null) => (date && isPlausible(date, today) ? date : null);
    const [first, last] = [known(start), current ? today : known(end)];
    return {
      path,
      from: first && toMonth(hasMonth(first) ? first : `${first}-01`),
      latestFrom: first && toMonth(hasMonth(first) ? first : `${first}-12`),
      to: last && toMonth(hasMonth(last) ? last : `${last}-12`),
    };
  });
  const starts = bounds.flatMap(({ from }) => from || []);
  const ends = bounds.flatMap(({ to }) => to || []);
  return bounds.flatMap(({ path, from, latestFrom, to }) => {
    if (from && latestFrom && to) return [from <= to ? { path, from, to } : { path, from: to, to: latestFrom }];
    if (from) {
      const next = Math.min(...starts.filter((start) => start > from));
      return [{ path, from, to: Number.isFinite(next) ? next - 1 : Math.max(from, toMonth(today)) }];
    }
    if (to) {
      const previous = Math.max(...ends.filter((end) => end < to));
      return [{ path, from: Number.isFinite(previous) ? previous + 1 : to, to }];
    }
    return [];
  });
}
