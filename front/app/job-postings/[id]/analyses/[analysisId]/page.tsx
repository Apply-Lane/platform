import { createAnalysis } from '@/analysis/actions';
import { AnalysisReport, isOutdated } from '@/analysis/analysis-report';
import { AnalysisUpdated } from '@/analysis/analysis-updated';
import { loadAnalysis } from '@/analysis/load';
import { Reanalyze } from '@/analysis/reanalyze';
import { loadJobPosting } from '@/job-posting/load';
import { ButtonLink } from '@/ui/button';
import { LocalDate } from '@/ui/local-date';
import { PageHeader } from '@/ui/page-header';

export const metadata = { title: 'Análisis · Apply Lane' };
export const dynamic = 'force-dynamic';

export default async function AnalysisPage({ params }: { params: Promise<{ id: string; analysisId: string }> }) {
  const { id, analysisId } = await params;
  const [jobPosting, analysis] = await Promise.all([loadJobPosting(id), loadAnalysis(id, analysisId)]);
  const action = createAnalysis.bind(null, id);

  return (
    <>
      <PageHeader
        title={`Análisis de ${jobPosting.role}`}
        description={
          <>
            {jobPosting.company}. Comparada con el CV base «{analysis.cvName}» el{' '}
            <LocalDate value={analysis.createdAt} format="withTime" />.{' '}
            <AnalysisUpdated key={analysis.id} createdAt={analysis.createdAt} />
          </>
        }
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
