import type { Analysis } from '@/api/client';
import { LANGUAGE_NAMES } from '@/forms/language';
import { CalendarDate, CalendarMonth } from '@/ui/local-date';
import { AnalysisRow, CvLocationLink } from './analysis-row';
import { EXPERIENCE_SOURCES, GAP_SOURCES, LANGUAGE_SOURCES } from './sources';
import { durationText, gapLinkText, notStartedText, uncountedText } from './texts';

export function RequirementsCard({ analysis }: { analysis: Analysis }) {
  const { experience, gaps, language } = analysis.requirements.computed;
  const hasJobs = experience.months > 0 || experience.uncountedJobs > 0;

  return (
    <section aria-labelledby="requirements" className="flex flex-col gap-300 card">
      <h2 id="requirements" className="title-2 text-text-primary">
        Requisitos
      </h2>
      <div className="flex flex-col gap-200">
        <div className="flex flex-col gap-25">
          <h3 className="title-3 text-text-primary">Datos calculados</h3>
          <p className="body-6 text-text-tertiary">
            Salen de las fechas y del idioma del CV, al <CalendarDate value={analysis.analyzedOn} />.
          </p>
        </div>
        <ul>
          <AnalysisRow title="Años de experiencia" sources={EXPERIENCE_SOURCES}>
            <Experience {...experience} />
          </AnalysisRow>
          {hasJobs && (
            <AnalysisRow
              mark={gaps.length > 0 ? 'notice' : undefined}
              title="Brechas de más de 6 meses"
              sources={GAP_SOURCES}
            >
              {gaps.length === 0 && (
                <p>{experience.uncountedJobs > 0 ? unconfirmedGaps(analysis.cvChanged) : 'No hay.'}</p>
              )}
              {gaps.length > 0 && (
                <ul className="flex flex-col gap-100">
                  {gaps.map((gap) => (
                    <li key={gap.from} className="flex flex-col">
                      <span>
                        {gap.mayBeCovered ? 'Quizás haya una brecha' : `${durationText(gap.months)} sin un puesto`}, de{' '}
                        <CalendarMonth value={gap.from} /> a <CalendarMonth value={gap.to} />.{' '}
                        {gap.mayBeCovered ? <MayBeCovered /> : <FillGap untilToday={gap.untilToday} />}
                      </span>
                      <CvLocationLink analysis={analysis} location={gap} text={gapLinkText(gap)} />
                    </li>
                  ))}
                </ul>
              )}
            </AnalysisRow>
          )}
          <AnalysisRow mark={language.needsEnglishCv ? 'notice' : undefined} title="Idioma" sources={LANGUAGE_SOURCES}>
            <p>
              {language.cv === language.jobPosting
                ? `La oferta y el CV están en ${LANGUAGE_NAMES[language.cv].toLowerCase()}.`
                : `La oferta está en ${LANGUAGE_NAMES[language.jobPosting].toLowerCase()} y el CV, en ${LANGUAGE_NAMES[language.cv].toLowerCase()}.`}
              {language.needsEnglishCv && ' Analizala con un CV base en inglés, o creá uno.'}
            </p>
          </AnalysisRow>
        </ul>
      </div>
    </section>
  );
}

const unconfirmedGaps = (cvChanged: boolean) =>
  cvChanged
    ? 'No se veían con las fechas que había.'
    : 'No se ven con las fechas que hay. Completá las que faltan para confirmarlo.';

const MayBeCovered = () => 'Puede cubrirla un puesto al que le faltan fechas o las tiene mal. Corregilas para saberlo.';

const FillGap = ({ untilToday }: { untilToday: boolean }) =>
  `${untilToday ? 'Si ya empezaste otra cosa, agregala. ' : ''}Si en ese tiempo estudiaste o hiciste algún proyecto, mostralo en el CV con sus fechas.`;

function Experience({ months, uncountedJobs, notStartedJobs }: Analysis['requirements']['computed']['experience']) {
  const uncounted = uncountedJobs > 0 && uncountedText(uncountedJobs);
  if (months === 0 && uncounted) return <p>Sin calcular. {uncounted}</p>;
  return (
    <>
      <p className="title-1 text-text-primary tabular-nums">
        {uncounted && 'Al menos '}
        {durationText(months)}
      </p>
      {months > 0 && <p>Meses con algún puesto o pasantía. Dos a la vez cuentan una sola vez.</p>}
      {months === 0 && notStartedJobs === 0 && (
        <p>Las pasantías también cuentan: si hiciste alguna, sumala en Experiencia.</p>
      )}
      {uncounted && <p>{uncounted}</p>}
      {notStartedJobs > 0 && <p>{notStartedText(notStartedJobs)}</p>}
    </>
  );
}
