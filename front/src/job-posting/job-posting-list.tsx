import Link from 'next/link';
import { analysisPath } from '@/analysis/paths';
import type { AnalysisSummary, JobPostingSummary } from '@/api/client';
import { CalendarDate, LocalDate } from '@/ui/local-date';
import { Skeleton } from '@/ui/skeleton';

const frame = 'overflow-hidden card p-0';
const cell = 'px-200 py-100 align-top wrap-break-word';
const dateColumn = 'w-[136px] whitespace-nowrap';
/** Con poco ancho, la empresa y el análisis van debajo del puesto y la fecha de carga queda en la oferta. */
const wideOnly = 'hidden @min-[600px]:table-cell';
const widestOnly = 'hidden @min-[760px]:table-cell';

export function JobPostingList({
  jobPostings,
  analyses,
}: {
  jobPostings: JobPostingSummary[];
  /** El último de cada oferta, o `null` si no se pudieron leer. */
  analyses: AnalysisSummary[] | null;
}) {
  const latest = new Map(analyses?.map((analysis) => [analysis.jobPostingId, analysis]));
  const analysisLink = (jobPosting: JobPostingSummary) =>
    analyses && <AnalysisLink jobPosting={jobPosting} analysis={latest.get(jobPosting.id)} />;

  return (
    <div className={frame}>
      <table className="w-full table-fixed border-collapse text-left">
        <caption className="sr-only">Ofertas guardadas</caption>
        <thead className="caption-4 text-text-tertiary">
          <tr className="border-0 border-b border-solid border-border-primary">
            <th scope="col" className="px-200 py-75 font-medium">
              Puesto
            </th>
            <th scope="col" className={`${wideOnly} w-[26%] px-200 py-75 font-medium`}>
              Empresa
            </th>
            <th scope="col" className={`${wideOnly} ${dateColumn} px-200 py-75 font-medium`}>
              Análisis
            </th>
            <th scope="col" className={`${dateColumn} px-200 py-75 font-medium`}>
              Publicada
            </th>
            <th scope="col" className={`${widestOnly} ${dateColumn} px-200 py-75 font-medium`}>
              Cargada
            </th>
          </tr>
        </thead>
        <tbody className="body-6 text-text-secondary">
          {jobPostings.map((jobPosting) => {
            const { id, company, role, publishedOn, createdAt } = jobPosting;
            return (
              <tr
                key={id}
                className="relative border-0 border-b border-solid border-border-primary transition-[background-color] duration-[var(--dur-color)] ease-brand last:border-b-0 hover:bg-surface-primary-hover active:bg-surface-secondary-hover"
              >
                <td className={cell}>
                  <Link
                    href={`/job-postings/${id}`}
                    className="rounded-r4 title-4 text-text-primary focus-ring after:absolute after:inset-0"
                  >
                    {role}
                  </Link>
                  <span className="block @min-[600px]:hidden">{company}</span>
                  <span className="block @min-[600px]:hidden">{analysisLink(jobPosting)}</span>
                </td>
                <td className={`${wideOnly} ${cell}`}>{company}</td>
                <td className={`${wideOnly} ${cell}`}>{analysisLink(jobPosting)}</td>
                <td className={`${cell} tabular-nums`}>
                  {publishedOn ? (
                    <CalendarDate value={publishedOn} format="medium" />
                  ) : (
                    <span className="text-text-tertiary">Sin fecha</span>
                  )}
                </td>
                <td className={`${widestOnly} ${cell} tabular-nums`}>
                  <LocalDate value={createdAt} format="medium" />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Va por encima del link de la fila, que la cubre entera. */
function AnalysisLink({
  jobPosting: { id, role },
  analysis,
}: {
  jobPosting: JobPostingSummary;
  analysis: AnalysisSummary | undefined;
}) {
  const text = analysis ? 'Ver análisis' : 'Analizar';
  return (
    <Link
      href={analysis ? analysisPath(analysis) : `/job-postings/${id}`}
      aria-label={analysis ? `${text} de ${role}` : `${text} ${role}`}
      className="relative z-[1] rounded-r4 text-text-primary underline underline-offset-2 focus-ring"
    >
      {text}
    </Link>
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
