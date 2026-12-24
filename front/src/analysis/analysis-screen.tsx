import type { Analysis, JobPosting } from '@/api/client';
import type { FormAction } from '@/api/result';
import { ButtonLink } from '@/ui/button';
import { PageHeader } from '@/ui/page-header';
import { AnalysisDescription } from './analysis-description';
import { AnalysisReport, isOutdated } from './analysis-report';
import { Reanalyze, ReanalyzeForm } from './reanalyze';

export function AnalysisScreen({
  jobPosting,
  analysis,
  action,
}: {
  jobPosting: Pick<JobPosting, 'role' | 'company'>;
  analysis: Analysis;
  action: FormAction<Analysis>;
}) {
  return (
    <ReanalyzeForm analysis={analysis} action={action}>
      <PageHeader
        title={`Análisis de ${jobPosting.role}`}
        description={<AnalysisDescription company={jobPosting.company} analysis={analysis} />}
        actions={
          <>
            <ButtonLink variant="secondary" href={`/job-postings/${analysis.jobPostingId}`}>
              Ver oferta
            </ButtonLink>
            {!isOutdated(analysis) && <Reanalyze variant="secondary" />}
          </>
        }
      />
      <AnalysisReport analysis={analysis} />
    </ReanalyzeForm>
  );
}
