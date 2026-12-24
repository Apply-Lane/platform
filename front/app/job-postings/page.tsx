import { Suspense } from 'react';
import { loadLatestAnalyses } from '@/analysis/load';
import { JobPostingList, JobPostingListSkeleton } from '@/job-posting/job-posting-list';
import { loadJobPostings } from '@/job-posting/load';
import { areaForPath } from '@/shell/areas';
import { AreaPage } from '@/ui/area-page';
import { LoadError } from '@/ui/load-error';
import { PageHeader } from '@/ui/page-header';

export const metadata = { title: 'Ofertas · Apply Lane' };
export const dynamic = 'force-dynamic';

const area = areaForPath('/job-postings');

export default function JobPostingsPage() {
  return (
    <Suspense
      fallback={
        <>
          <PageHeader title={area.label} description={area.description} />
          <JobPostingListSkeleton />
        </>
      }
    >
      <JobPostings />
    </Suspense>
  );
}

async function JobPostings() {
  const [result, analyses] = await Promise.all([loadJobPostings(), loadLatestAnalyses()]);
  if (result.ok && result.data.length === 0) return <AreaPage area={area} />;
  return (
    <>
      <PageHeader title={area.label} description={area.description} />
      {result.ok ? (
        <JobPostingList jobPostings={result.data} analyses={analyses.ok ? analyses.data : null} />
      ) : (
        <LoadError message={result.error.message} />
      )}
    </>
  );
}
