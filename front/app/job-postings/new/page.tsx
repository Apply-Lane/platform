import { createJobPosting } from '@/job-posting/actions';
import { CreateJobPostingForm } from '@/job-posting/create-job-posting-form';
import { loadLlmSettings } from '@/llm/load';
import { PageHeader } from '@/ui/page-header';

export const metadata = { title: 'Nueva oferta · Apply Lane' };

export const dynamic = 'force-dynamic';

export default async function NewJobPostingPage() {
  const llm = await loadLlmSettings();

  return (
    <>
      <PageHeader
        title="Nueva oferta"
        description="Pegá el texto completo y cargá los datos. Guardar una oferta no es postular."
      />
      {/* Si no se pudo leer la configuración, la carga a mano sigue. */}
      <CreateJobPostingForm
        action={createJobPosting}
        provider={llm.ok ? (llm.data.settings?.provider ?? null) : null}
      />
    </>
  );
}
