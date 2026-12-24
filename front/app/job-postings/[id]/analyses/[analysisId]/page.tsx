import { requestedAt } from '@/api/requested-at';
import { createAnalysis } from '@/analysis/actions';
import { AnalysisScreen } from '@/analysis/analysis-screen';
import { loadAnalysis } from '@/analysis/load';
import { RefreshAfterEdits } from '@/cv-editor/refresh-after-edits';
import { loadJobPosting } from '@/job-posting/load';

export const metadata = { title: 'Análisis · Apply Lane' };
export const dynamic = 'force-dynamic';

export default async function AnalysisPage({ params }: { params: Promise<{ id: string; analysisId: string }> }) {
  const { id, analysisId } = await params;
  const loadedAt = requestedAt();
  const [jobPosting, analysis] = await Promise.all([loadJobPosting(id), loadAnalysis(id, analysisId)]);

  return (
    <>
      <RefreshAfterEdits loadedAt={loadedAt} />
      <AnalysisScreen jobPosting={jobPosting} analysis={analysis} action={createAnalysis.bind(null, id)} />
    </>
  );
}
