import Link from 'next/link';
import type { JobPostingSummary } from '@/api/client';
import { CalendarDate, LocalDate } from '@/ui/local-date';
import { Skeleton } from '@/ui/skeleton';

const frame = 'overflow-hidden rounded-r16 border border-border-primary bg-surface-primary';
const cell = 'px-200 py-100 align-top [overflow-wrap:anywhere]';

export function JobPostingList({ jobPostings }: { jobPostings: JobPostingSummary[] }) {
  return (
    <div className={frame}>
      <table className="w-full table-fixed border-collapse text-left">
        <caption className="sr-only">Ofertas guardadas</caption>
        <thead className="caption-4 text-text-tertiary">
          <tr className="border-0 border-b border-solid border-border-primary">
            <th scope="col" className="w-[34%] px-200 py-75 font-medium">
              Puesto
            </th>
            <th scope="col" className="w-[26%] px-200 py-75 font-medium">
              Empresa
            </th>
            <th scope="col" className="px-200 py-75 font-medium">
              Publicada
            </th>
            <th scope="col" className="px-200 py-75 font-medium">
              Cargada
            </th>
          </tr>
        </thead>
        <tbody className="body-6 text-text-secondary">
          {jobPostings.map(({ id, company, role, publishedOn, createdAt }) => (
            <tr
              key={id}
              className="relative border-0 border-b border-solid border-border-primary transition-[background-color] duration-[var(--dur-color)] ease-brand last:border-b-0 hover:bg-surface-primary-hover"
            >
              <td className={cell}>
                <Link
                  href={`/ofertas/${id}`}
                  className="rounded-r4 title-4 text-text-primary focus-ring after:absolute after:inset-0"
                >
                  {role}
                </Link>
              </td>
              <td className={cell}>{company}</td>
              <td className={`${cell} tabular-nums`}>
                {publishedOn ? (
                  <CalendarDate value={publishedOn} />
                ) : (
                  <span className="text-text-tertiary">Sin fecha</span>
                )}
              </td>
              <td className={`${cell} tabular-nums`}>
                <LocalDate value={createdAt} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function JobPostingListSkeleton() {
  return (
    <div role="status" aria-label="Cargando ofertas" className={`${frame} flex flex-col gap-200 p-200`}>
      {['w-[60%]', 'w-[72%]', 'w-[48%]', 'w-[66%]'].map((width) => (
        <Skeleton key={width} className={`h-[20px] rounded-r4 ${width}`} />
      ))}
    </div>
  );
}
