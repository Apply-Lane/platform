import type { Analysis } from '@/api/client';
import type { FormAction } from '@/api/result';
import { Icon } from '@/shell/icons';
import { ParsingCard } from './parsing-card';
import { Reanalyze } from './reanalyze';
import { RequirementsCard } from './requirements-card';

/** Las categorías que hay, una por tarjeta. Una categoría nueva suma la suya. */
export function AnalysisReport({ analysis, action }: { analysis: Analysis; action: FormAction<Analysis> }) {
  return (
    <>
      {analysis.cvChanged && (
        <section
          aria-labelledby="cv-changed"
          className="flex flex-col items-start gap-200 card @min-[640px]:flex-row @min-[640px]:items-center"
        >
          <Icon name="warning" size={24} className="shrink-0 text-icon-default" />
          <div className="flex min-w-0 flex-1 flex-col gap-25">
            <h2 id="cv-changed" className="title-3 text-text-primary">
              El CV cambió después de este análisis
            </h2>
            <p className="body-6 text-text-tertiary">
              Lo de abajo es del CV como estaba. Volvé a analizar para ver cómo quedó.
            </p>
          </div>
          <Reanalyze cvId={analysis.cvId} variant="primary" action={action} />
        </section>
      )}
      <div className="grid items-start gap-300 @min-[900px]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <ParsingCard analysis={analysis} />
        <RequirementsCard analysis={analysis} />
      </div>
    </>
  );
}
