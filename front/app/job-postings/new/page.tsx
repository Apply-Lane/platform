import { createJobPosting } from '@/job-posting/actions';
import { CreateJobPostingForm } from '@/job-posting/create-job-posting-form';
import { PageHeader } from '@/ui/page-header';

export const metadata = { title: 'Nueva oferta · Apply Lane' };

export default function NewJobPostingPage() {
  return (
    <>
      <PageHeader
        title="Nueva oferta"
        description="Pegá el texto completo y cargá los datos. Guardar una oferta no es postular."
      />
      <CreateJobPostingForm action={createJobPosting} />
    </>
  );
}
