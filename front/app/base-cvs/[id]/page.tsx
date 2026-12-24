import { pageTitle } from '@/api/page-title';
import { loadBaseCv } from '@/base-cv/load';
import { CvEditor } from '@/cv-editor/cv-editor';
import { LANGUAGE_NAMES } from '@/forms/language';
import { PageHeader } from '@/ui/page-header';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ id: string }>;
}

export const generateMetadata = ({ params }: Props) =>
  pageTitle('CV base', async () => {
    return (await loadBaseCv((await params).id)).name;
  });

export default async function BaseCvPage({ params }: Props) {
  const { id } = await params;
  const cv = await loadBaseCv(id);

  return (
    <>
      <PageHeader
        title={cv.name}
        description={`CV base en ${LANGUAGE_NAMES[cv.language].toLowerCase()}. Los cambios se guardan solos.`}
      />
      <CvEditor key={id} cv={cv} />
    </>
  );
}
