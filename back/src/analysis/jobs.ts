import type { CvContentDto } from '../cv/index.js';

type Job = CvContentDto['experience'][number];

const FIRST_YEAR = 1900;
const YEARS_AHEAD = 10;

/** Los puestos que salen en el CV, con su ruta. Uno recién agregado, sin nada cargado, no sale. */
export function visibleJobs({ experience }: CvContentDto): { job: Job; path: string }[] {
  return experience
    .map((job, index) => ({ job, path: `experience.${index}` }))
    .filter(({ job: { role, company, location, dates, bullets } }) => {
      const texts = [role, company, location, dates.start, dates.end, ...bullets.map(({ text }) => text)];
      return texts.some((text) => text?.trim());
    });
}

/** `date` es `YYYY` o `YYYY-MM`. */
export function isPlausible(date: string, today: string): boolean {
  const year = Number(date.slice(0, 4));
  return year >= FIRST_YEAR && year <= Number(today.slice(0, 4)) + YEARS_AHEAD;
}

export const hasMonth = (date: string) => date.length > 'YYYY'.length;

/** Si una de las dos no tiene mes, se comparan los años. */
export function isInverted(start: string, end: string): boolean {
  const precision = Math.min(start.length, end.length);
  return end.slice(0, precision) < start.slice(0, precision);
}
