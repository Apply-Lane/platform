import type { Metadata } from 'next';
import { loadBaseCv } from '@/base-cv/load';
import { CvEditor } from '@/cv-editor/cv-editor';
import { LANGUAGE_NAMES } from '@/forms/language';
import { PageHeader } from '@/ui/page-header';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { name } = await loadBaseCv((await params).id);
  return { title: `${name} · CV base · Apply Lane` };
}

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
