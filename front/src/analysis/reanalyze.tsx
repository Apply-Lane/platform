'use client';

import { unstable_rethrow } from 'next/navigation';
import type { Analysis } from '@/api/client';
import type { FormAction } from '@/api/result';
import { Button } from '@/ui/button';
import { InlineError } from '@/ui/inline-error';
import { setReanalyzedFrom } from './analysis-updated';
import { useAnalysisForm } from './use-analysis-form';

/** Agrega un análisis nuevo con el mismo CV: el anterior queda guardado (D02, #68, pregunta 12, a confirmar). */
export function Reanalyze({
  analysis: { cvId, createdAt },
  variant,
  action,
}: {
  analysis: Pick<Analysis, 'cvId' | 'createdAt'>;
  variant: 'primary' | 'secondary';
  action: FormAction<Analysis>;
}) {
  const form = useAnalysisForm(async (data) => {
    setReanalyzedFrom(createdAt);
    try {
      const result = await action(data);
      setReanalyzedFrom(null);
      return result;
    } catch (error) {
      // Si salió bien llega como la redirección a la página del nuevo, y la marca queda para que lo anuncie.
      unstable_rethrow(error);
      setReanalyzedFrom(null);
      throw error;
    }
  });
  return (
    <form onSubmit={form.onSubmit} className="flex flex-col items-start gap-100">
      <input type="hidden" name="cvId" value={cvId} />
      <Button type="submit" variant={variant} disabled={form.pending}>
        {form.pending ? 'Analizando' : 'Volver a analizar'}
      </Button>
      <InlineError>{form.error?.message}</InlineError>
    </form>
  );
}
