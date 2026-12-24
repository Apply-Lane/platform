import { saveBaseCvContent } from '@/base-cv/actions';
import { loadBaseCv } from '@/base-cv/load';
import { CvEditor } from '@/cv-editor/cv-editor';
import { LANGUAGE_NAMES } from '@/forms/language';
import { PageHeader } from '@/ui/page-header';

export const metadata = { title: 'CV base · Apply Lane' };
export const dynamic = 'force-dynamic';

export default async function BaseCvPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cv = await loadBaseCv(id);

  return (
    <>
      <PageHeader
        title={cv.name}
        description={`CV base en ${LANGUAGE_NAMES[cv.language].toLowerCase()}. Los cambios se guardan solos.`}
      />
      <CvEditor key={id} cv={cv} save={saveBaseCvContent.bind(null, id)} />
    </>
  );
}
