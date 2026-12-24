import { createAnalysis } from '@/analysis/actions';
import { loadAnalyses } from '@/analysis/load';
import { pageTitle } from '@/api/page-title';
import { requestedAt } from '@/api/requested-at';
import { loadBaseCvs } from '@/base-cv/load';
import { RefreshAfterEdits } from '@/cv-editor/refresh-after-edits';
import { deleteJobPosting, updateJobPosting } from '@/job-posting/actions';
import { DeleteJobPosting } from '@/job-posting/delete-job-posting';
import { JobPostingDetail } from '@/job-posting/job-posting-detail';
import { loadJobPosting } from '@/job-posting/load';
import { LocalDate } from '@/ui/local-date';
import { PageHeader } from '@/ui/page-header';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ id: string }>;
}

export const generateMetadata = ({ params }: Props) =>
  pageTitle('Oferta', async () => {
    const { role, company } = await loadJobPosting((await params).id);
    return `${role}, ${company}`;
  });

export default async function JobPostingPage({ params }: Props) {
  const { id } = await params;
  const loadedAt = requestedAt();
  const [jobPosting, baseCvs, analyses] = await Promise.all([loadJobPosting(id), loadBaseCvs(), loadAnalyses(id)]);

  return (
    <>
      <RefreshAfterEdits loadedAt={loadedAt} />
      <PageHeader
        title={jobPosting.role}
        description={
          <>
            {jobPosting.company}. Cargada el <LocalDate value={jobPosting.createdAt} />.
          </>
        }
        actions={<DeleteJobPosting jobPosting={jobPosting} action={deleteJobPosting.bind(null, id)} />}
      />
      <JobPostingDetail
        jobPosting={jobPosting}
        baseCvs={baseCvs}
        analyses={analyses}
        analyzeAction={createAnalysis.bind(null, id)}
        updateAction={updateJobPosting.bind(null, id)}
      />
      <section aria-labelledby="job-posting-text" className="flex flex-col gap-100 card">
        <h2 id="job-posting-text" className="title-2 text-text-primary">
          Texto de la oferta
        </h2>
        <p className="body-3 max-w-[70ch] whitespace-pre-wrap text-text-secondary wrap-break-word">{jobPosting.text}</p>
      </section>
    </>
  );
}
