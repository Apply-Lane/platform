import { Suspense } from 'react';
import { BaseCvList, BaseCvListSkeleton } from '@/base-cv/base-cv-list';
import { loadBaseCvs } from '@/base-cv/load';
import { areaForPath } from '@/shell/areas';
import { AreaPage } from '@/ui/area-page';
import { LoadError } from '@/ui/load-error';
import { PageHeader } from '@/ui/page-header';

export const metadata = { title: 'CVs base · Apply Lane' };
export const dynamic = 'force-dynamic';

const area = areaForPath('/cvs-base');

export default function BaseCvsPage() {
  return (
    <Suspense
      fallback={
        <>
          <PageHeader title={area.label} description={area.description} />
          <BaseCvListSkeleton />
        </>
      }
    >
      <BaseCvs />
    </Suspense>
  );
}

async function BaseCvs() {
  const result = await loadBaseCvs();
  if (result.ok && result.data.length === 0) return <AreaPage area={area} />;
  return (
    <>
      <PageHeader title={area.label} description={area.description} />
      {result.ok ? <BaseCvList baseCvs={result.data} /> : <LoadError message={result.error.message} />}
    </>
  );
}
