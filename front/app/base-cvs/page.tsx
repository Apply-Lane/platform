import { Suspense } from 'react';
import { requestedAt } from '@/api/requested-at';
import { deleteBaseCv, duplicateBaseCv, updateBaseCv } from '@/base-cv/actions';
import { BaseCvList, BaseCvListSkeleton } from '@/base-cv/base-cv-list';
import { loadBaseCvs } from '@/base-cv/load';
import { RefreshAfterEdits } from '@/cv-editor/refresh-after-edits';
import { areaForPath } from '@/shell/areas';
import { AreaEmptyState } from '@/ui/area-page';
import { LoadError } from '@/ui/load-error';
import { PageHeader } from '@/ui/page-header';

export const metadata = { title: 'CVs base · Apply Lane' };
export const dynamic = 'force-dynamic';

const area = areaForPath('/base-cvs');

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
  const loadedAt = requestedAt();
  const result = await loadBaseCvs();
  return (
    <>
      <RefreshAfterEdits loadedAt={loadedAt} />
      <PageHeader title={area.label} description={area.description} />
      {result.ok ? (
        <BaseCvList
          baseCvs={result.data}
          actions={{ update: updateBaseCv, duplicate: duplicateBaseCv, remove: deleteBaseCv }}
          empty={<AreaEmptyState area={area} />}
        />
      ) : (
        <LoadError message={result.error.message} />
      )}
    </>
  );
}
