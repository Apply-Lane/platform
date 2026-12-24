import type { Analysis } from '@/api/client';
import { LocalDate } from '@/ui/local-date';
import { AnalysisUpdated } from './analysis-updated';

export function AnalysisDescription({
  company,
  analysis: { id, cvName, createdAt },
}: {
  company: string;
  analysis: Pick<Analysis, 'id' | 'cvName' | 'createdAt'>;
}) {
  return (
    <>
      Oferta de {company}, comparada con el CV base «{cvName}» el <LocalDate value={createdAt} format="withTime" />.{' '}
      <AnalysisUpdated key={id} createdAt={createdAt} />
    </>
  );
}
