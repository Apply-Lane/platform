import { loadBaseCv } from '@/base-cv/load';
import { LANGUAGE_NAMES } from '@/forms/language';
import { ButtonLink } from '@/ui/button';
import { EmptyState } from '@/ui/empty-state';
import { LocalDate } from '@/ui/local-date';
import { PageHeader } from '@/ui/page-header';

export const metadata = { title: 'CV base · Apply Lane' };
export const dynamic = 'force-dynamic';

export default async function BaseCvPage({ params }: { params: Promise<{ id: string }> }) {
  const { name, language, updatedAt } = await loadBaseCv((await params).id);

  return (
    <>
      <PageHeader
        title={name}
        description={
          <>
            {LANGUAGE_NAMES[language]}. Editado el <LocalDate value={updatedAt} />.
          </>
        }
      />
      <EmptyState
        icon="file"
        title="Este CV todavía está vacío"
        text="El CV ya está guardado. El editor para completarlo todavía no está disponible."
        actions={
          <ButtonLink variant="secondary" href="/base-cvs">
            Ver mis CVs base
          </ButtonLink>
        }
      />
    </>
  );
}
