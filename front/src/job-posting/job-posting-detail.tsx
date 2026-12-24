'use client';

import { useRef } from 'react';
import { AnalysisSection } from '@/analysis/analysis-section';
import type { Analysis, AnalysisSummary, BaseCvSummary, JobPosting, JobPostingChange } from '@/api/client';
import type { ActionResult, FormAction } from '@/api/result';
import { LoadError } from '@/ui/load-error';
import { EditJobPostingForm, type JobPostingDraft } from './edit-job-posting-form';

const UNSAVED = {
  code: null,
  message: 'Guardá los cambios de la oferta antes de analizar: el análisis usa los datos guardados.',
  fields: {},
};

/** El análisis y los datos de una oferta van juntos: con cambios sin guardar no se analiza. */
export function JobPostingDetail({
  jobPosting,
  baseCvs,
  analyses,
  analyzeAction,
  updateAction,
}: {
  jobPosting: JobPosting;
  baseCvs: ActionResult<BaseCvSummary[]>;
  analyses: ActionResult<AnalysisSummary[]>;
  analyzeAction: FormAction<Analysis>;
  updateAction: (change: JobPostingChange) => Promise<ActionResult<JobPosting>>;
}) {
  const draft = useRef<JobPostingDraft>(null);

  return (
    <>
      {baseCvs.ok && analyses.ok ? (
        <AnalysisSection
          baseCvs={baseCvs.data}
          analyses={analyses.data}
          hasText={jobPosting.text.trim() !== ''}
          action={async (form) => (draft.current?.unsaved() ? { ok: false, error: UNSAVED } : analyzeAction(form))}
        />
      ) : (
        <LoadError message="No pudimos cargar el análisis. Probá de nuevo en unos segundos." />
      )}
      <EditJobPostingForm ref={draft} jobPosting={jobPosting} action={updateAction} />
    </>
  );
}
