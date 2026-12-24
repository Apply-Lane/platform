import { deleteJobPosting, updateJobPosting } from '@/job-posting/actions';
import { DeleteJobPosting } from '@/job-posting/delete-job-posting';
import { EditJobPostingForm } from '@/job-posting/edit-job-posting-form';
import { loadJobPosting } from '@/job-posting/load';
import { LocalDate } from '@/ui/local-date';

export const metadata = { title: 'Oferta · Apply Lane' };
export const dynamic = 'force-dynamic';

export default async function JobPostingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const jobPosting = await loadJobPosting(id);

  return (
    <>
      <div className="flex items-start justify-between gap-300">
        <div className="flex min-w-0 flex-col gap-50 [overflow-wrap:anywhere]">
          <h1 className="heading-3 text-text-primary">{jobPosting.role}</h1>
          <p className="body-6 text-text-tertiary">
            {jobPosting.company}. Cargada el <LocalDate value={jobPosting.createdAt} />.
          </p>
        </div>
        <DeleteJobPosting jobPosting={jobPosting} action={deleteJobPosting.bind(null, id)} />
      </div>
      <EditJobPostingForm jobPosting={jobPosting} action={updateJobPosting.bind(null, id)} />
      <section
        aria-labelledby="job-posting-text"
        className="flex flex-col gap-100 rounded-r16 border border-border-primary bg-surface-primary p-300"
      >
        <h2 id="job-posting-text" className="title-2 text-text-primary">
          Texto de la oferta
        </h2>
        <p className="body-3 max-w-[70ch] whitespace-pre-wrap text-text-secondary [overflow-wrap:anywhere]">
          {jobPosting.text}
        </p>
      </section>
    </>
  );
}
