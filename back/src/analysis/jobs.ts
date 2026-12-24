import { isBefore, isPlausibleDate, type CvContentDto } from '../cv/index.js';

type Job = CvContentDto['experience'][number];
export type JobDates = Job['dates'];

/** Los puestos que salen en el CV, con su ruta. Uno recién agregado, sin nada cargado, no sale. */
export function visibleJobs({ experience }: CvContentDto): { job: Job; path: string }[] {
  return experience
    .map((job, index) => ({ job, path: `experience.${index}` }))
    .filter(({ job: { role, company, location, dates, bullets } }) => {
      const texts = [role, company, location, dates.start, dates.end, ...bullets.map(({ text }) => text)];
      return texts.some((text) => text?.trim());
    });
}

export const isPlausible = (date: string, today: string) => isPlausibleDate(date, Number(today.slice(0, 4)));

export const hasMonth = (date: string) => date.length > 'YYYY'.length;

/** Un trabajo actual que empieza después de hoy: una de las dos cosas está mal. */
export const isNotStarted = ({ start, current }: JobDates, today: string) =>
  current && !!start && isBefore(today, start);

/** Las fechas que se pueden usar: sin las que faltan ni las imposibles. */
export function knownDates(dates: JobDates, today: string) {
  const known = (date: string | null) => (date && isPlausible(date, today) ? date : null);
  const start = isNotStarted(dates, today) ? null : known(dates.start);
  const end = dates.current ? today : known(dates.end);
  return { start, end, inverted: !!start && !!end && isBefore(end, start) };
}
