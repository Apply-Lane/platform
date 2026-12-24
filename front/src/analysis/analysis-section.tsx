import Link from 'next/link';
import type { Analysis, AnalysisSummary, BaseCvSummary } from '@/api/client';
import type { ActionError, FormAction } from '@/api/result';
import { ButtonLink } from '@/ui/button';
import { EmptyState } from '@/ui/empty-state';
import { LocalDate } from '@/ui/local-date';
import { AnalyzeForm } from './analyze-form';
import { analysisPath } from './paths';

/** En una oferta: pedir un análisis y volver a ver los guardados. */
export function AnalysisSection({
  baseCvs,
  analyses,
  hasText,
  solved,
  action,
}: {
  baseCvs: BaseCvSummary[];
  analyses: AnalysisSummary[];
  hasText: boolean;
  solved?: ActionError;
  action: FormAction<Analysis>;
}) {
  if (baseCvs.length === 0) {
    return (
      <EmptyState
        icon="file"
        title="Falta un CV base para analizar"
        text="El análisis compara esta oferta con un CV base. Creá uno y volvé acá."
        actions={<ButtonLink href="/base-cvs/new">Nuevo CV base</ButtonLink>}
      />
    );
  }

  return (
    <section aria-labelledby="analysis" className="flex flex-col gap-200 card">
      <h2 id="analysis" className="title-2 text-text-primary">
        Análisis
      </h2>
      <AnalyzeForm baseCvs={baseCvs} hasText={hasText} solved={solved} action={action} />
      {analyses.length > 0 && (
        <div className="flex flex-col gap-75">
          <h3 id="saved-analyses" className="title-4 text-text-primary">
            Análisis guardados
          </h3>
          <ul aria-labelledby="saved-analyses" className="body-6">
            {analyses.map((analysis) => (
              <li
                key={analysis.id}
                className="border-0 border-t border-solid border-border-primary py-100 wrap-break-word last:pb-0"
              >
                <Link
                  href={analysisPath(analysis)}
                  className="rounded-r4 text-text-primary underline underline-offset-2 focus-ring"
                >
                  {analysis.cvName}, <LocalDate value={analysis.createdAt} format="withTime" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
