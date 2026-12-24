import type { ReactNode } from 'react';
import type { Analysis } from '@/api/client';
import { AnalysisRow, CvLocationLink } from './analysis-row';
import { CHECK_SOURCES } from './sources';
import { CHECK_TEXTS, findingText } from './texts';

type Check = Analysis['parsing']['checks'][number];

export function ParsingCard({ analysis }: { analysis: Analysis }) {
  const withStatus = (status: Check['status']) => analysis.parsing.checks.filter((check) => check.status === status);

  return (
    <section aria-labelledby="parsing" className="flex flex-col gap-300 card">
      <div className="flex flex-col gap-25">
        <h2 id="parsing" className="title-2 text-text-primary">
          Parseo
        </h2>
        <p className="body-6 text-text-tertiary">Lo que ayuda o impide que un programa de selección lea bien el CV.</p>
      </div>
      <Group title="Para corregir" checks={withStatus('failed')}>
        {({ check, findings }) => (
          <AnalysisRow key={check} mark="failed" title={CHECK_TEXTS[check].title} sources={CHECK_SOURCES[check]}>
            <ul className="flex flex-col gap-100">
              {findings.map((finding) => {
                const { problem, fix } = findingText(finding);
                return (
                  <li key={`${finding.code} ${finding.field}`} className="flex flex-col">
                    <span>
                      {problem} {fix}
                    </span>
                    <CvLocationLink analysis={analysis} location={finding} />
                  </li>
                );
              })}
            </ul>
          </AnalysisRow>
        )}
      </Group>
      <Group title="Bien" checks={withStatus('passed')}>
        {metRow}
      </Group>
      <Group title="Garantizado por el template" checks={withStatus('guaranteed')}>
        {metRow}
      </Group>
    </section>
  );
}

const metRow = ({ check }: Check) => (
  <AnalysisRow key={check} mark="met" title={CHECK_TEXTS[check].title} sources={CHECK_SOURCES[check]}>
    <p>{CHECK_TEXTS[check].met}</p>
  </AnalysisRow>
);

function Group({ title, checks, children }: { title: string; checks: Check[]; children: (check: Check) => ReactNode }) {
  if (checks.length === 0) return null;
  return (
    <div className="flex flex-col gap-200">
      <h3 className="title-3 text-text-primary">{title}</h3>
      <ul>{checks.map(children)}</ul>
    </div>
  );
}
