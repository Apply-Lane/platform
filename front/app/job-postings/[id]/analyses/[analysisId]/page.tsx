import type { Metadata } from 'next';
import { requestedAt } from '@/api/requested-at';
import { createAnalysis } from '@/analysis/actions';
import { AnalysisDescription } from '@/analysis/analysis-description';
import { AnalysisReport, isOutdated } from '@/analysis/analysis-report';
import { loadAnalysis } from '@/analysis/load';
import { Reanalyze } from '@/analysis/reanalyze';
import { RefreshAfterEdits } from '@/cv-editor/refresh-after-edits';
import { loadJobPosting } from '@/job-posting/load';
import { ButtonLink } from '@/ui/button';
import { PageHeader } from '@/ui/page-header';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ id: string; analysisId: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { role, company } = await loadJobPosting((await params).id);
  return { title: `${role}, ${company} · Análisis · Apply Lane` };
}

export default async function AnalysisPage({ params }: Props) {
  const { id, analysisId } = await params;
  const loadedAt = requestedAt();
  const [jobPosting, analysis] = await Promise.all([loadJobPosting(id), loadAnalysis(id, analysisId)]);
  const action = createAnalysis.bind(null, id);

  return (
    <>
      <RefreshAfterEdits loadedAt={loadedAt} />
      <PageHeader
        title={`Análisis de ${jobPosting.role}`}
        description={<AnalysisDescription company={jobPosting.company} analysis={analysis} />}
        actions={
          <>
            <ButtonLink variant="secondary" href={`/job-postings/${id}`}>
              Ver oferta
            </ButtonLink>
            {!isOutdated(analysis) && <Reanalyze analysis={analysis} variant="secondary" action={action} />}
          </>
        }
      />
      <AnalysisReport analysis={analysis} action={action} />
    </>
  );
}
