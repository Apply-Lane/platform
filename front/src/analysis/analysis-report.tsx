import type { Analysis } from '@/api/client';
import type { FormAction } from '@/api/result';
import { Icon } from '@/shell/icons';
import { ParsingCard } from './parsing-card';
import { Reanalyze } from './reanalyze';
import { RequirementsCard } from './requirements-card';

/** Si ya no es de lo que hay ahora. */
export const isOutdated = ({ cvChanged, jobPostingChanged }: Analysis) => cvChanged || jobPostingChanged;

/** Las categorías que hay, una por tarjeta. Una categoría nueva suma la suya. */
export function AnalysisReport({ analysis, action }: { analysis: Analysis; action: FormAction<Analysis> }) {
  return (
    <>
      {isOutdated(analysis) && (
        <section
          aria-labelledby="outdated"
          className="flex flex-col items-start gap-200 card @min-[640px]:flex-row @min-[640px]:items-center"
        >
          <Icon name="warning" size={24} className="shrink-0 text-icon-default" />
          <div className="flex min-w-0 flex-1 flex-col gap-25">
            <h2 id="outdated" className="title-3 text-text-primary">
              {whatChanged(analysis)} después de este análisis
            </h2>
            <p className="body-6 text-text-tertiary">
              Lo de abajo es de antes del cambio. Volvé a analizar para ver cómo quedó.
            </p>
          </div>
          <Reanalyze analysis={analysis} variant="primary" action={action} />
        </section>
      )}
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-300 @min-[900px]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <ParsingCard analysis={analysis} />
        <RequirementsCard analysis={analysis} />
      </div>
    </>
  );
}

function whatChanged({ cvChanged, jobPostingChanged }: Analysis): string {
  if (cvChanged && jobPostingChanged) return 'El CV y el idioma de la oferta cambiaron';
  return cvChanged ? 'El CV cambió' : 'El idioma de la oferta cambió';
}
