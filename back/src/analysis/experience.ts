import type { CvContentDto } from '../cv/index.js';
import type { ExperienceDto, GapDto } from './analysis-result.dto.js';
import { locate } from './cv-location.js';
import { hasMonth, knownDates, visibleJobs, type JobDates } from './jobs.js';
import { formatMonth, toMonth, type Month, type Period } from './months.js';

/** Una brecha es de más de estos meses sin ningún puesto (alcance §5.3). */
const LONGEST_UNNOTICED_GAP = 6;

/**
 * Los meses en los que hubo algún puesto, contando el primero y el último de cada uno. Suman solo los puestos con mes y
 * año en las dos fechas: los demás se informan aparte, para no decir más experiencia que la que se puede comprobar.
 */
export function experienceOf(content: CvContentDto, today: string): ExperienceDto {
  const periods = visibleJobs(content).map(({ job }) => exactPeriod(job.dates, today));
  const known = periods.filter((period) => period !== null);
  const started = known.filter(({ from }) => from <= toMonth(today));
  return {
    months: new Set(started.flatMap((period) => monthsOf(period, today))).size,
    uncountedJobs: periods.length - known.length,
    notStartedJobs: known.length - started.length,
  };
}

/** Los huecos entre un puesto y el siguiente, y desde el último hasta hoy. */
export function gapsOf(content: CvContentDto, today: string): GapDto[] {
  const thisMonth = toMonth(today);
  const jobs = likelyPeriods(content, today)
    .filter(({ from }) => from <= thisMonth)
    .sort((a, b) => a.from - b.from);
  const uncertain = visibleJobs(content).flatMap(({ job, path }) => uncertainPeriod(job.dates, path, today) ?? []);
  const gaps: GapDto[] = [];
  let last = jobs[0];
  if (!last) return gaps;
  for (const next of [...jobs.slice(1), { from: thisMonth + 1, to: thisMonth + 1, path: null }]) {
    const [from, to] = [last.to + 1, next.from - 1];
    const months = to - from + 1;
    if (months > LONGEST_UNNOTICED_GAP) {
      const covering = uncertain.find((period) => period.from <= to && period.to >= from);
      gaps.push({
        from: formatMonth(from),
        to: formatMonth(to),
        months,
        untilToday: next.path === null,
        mayBeCovered: covering !== undefined,
        ...locate(content, covering?.path ?? `${last.path}.dates.end`),
      });
    }
    if (next.path !== null && next.to > last.to) last = next;
  }
  return gaps;
}

function exactPeriod(dates: JobDates, today: string): Period | null {
  const { start, end, inverted } = knownDates(dates, today);
  if (!start || !end || inverted || !hasMonth(start) || !hasMonth(end)) return null;
  return { from: toMonth(start), to: toMonth(end) };
}

function monthsOf({ from, to }: Period, today: string): Month[] {
  return Array.from({ length: Math.min(to, toMonth(today)) - from + 1 }, (_, index) => from + index);
}

/**
 * Entre qué meses pudo ser un puesto al que le falta una fecha o la tiene mal, con la ruta de esa fecha. `null` si se
 * sabe cuándo fue.
 */
function uncertainPeriod(dates: JobDates, path: string, today: string): (Period & { path: string }) | null {
  const { start, end, inverted } = knownDates(dates, today);
  if (start && end && !inverted) return null;
  return {
    from: start && !inverted ? toMonth(firstMonth(start)) : -Infinity,
    to: end && !inverted ? toMonth(lastMonth(end)) : Infinity,
    path: `${path}.dates.${start && !inverted ? 'end' : 'start'}`,
  };
}

/**
 * Cuándo fue cada puesto, sin señalar un hueco que quizás no existe: el año solo vale entero, y a uno sin fin se lo
 * extiende hasta el puesto siguiente.
 */
function likelyPeriods(content: CvContentDto, today: string): (Period & { path: string })[] {
  const bounds = visibleJobs(content).map(({ job, path }) => {
    const { start, end, inverted } = knownDates(job.dates, today);
    // Invertidas, no se sabe cuál está mal: vale todo lo que hay entre las dos.
    const [first, last] = inverted ? [end, start] : [start, end];
    return { path, from: first && toMonth(firstMonth(first)), to: last && toMonth(lastMonth(last)) };
  });
  const starts = bounds.flatMap(({ from }) => from || []);
  const ends = bounds.flatMap(({ to }) => to || []);
  return bounds.flatMap(({ path, from, to }) => {
    if (from && to) return [{ path, from, to }];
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

const firstMonth = (date: string) => (hasMonth(date) ? date : `${date}-01`);
const lastMonth = (date: string) => (hasMonth(date) ? date : `${date}-12`);
