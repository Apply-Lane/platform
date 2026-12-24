'use client';

import type { Analysis } from '@/api/client';
import type { FormAction } from '@/api/result';
import { Button } from '@/ui/button';
import { InlineError } from '@/ui/inline-error';
import { setReanalyzedFrom } from './analysis-updated';
import { useAnalysisForm } from './use-analysis-form';

/** Agrega un análisis nuevo con el mismo CV: el anterior queda guardado (D02, #68, pregunta 12, a confirmar). */
export function Reanalyze({
  analysis: { id, cvId },
  variant,
  action,
}: {
  analysis: Pick<Analysis, 'id' | 'cvId'>;
  variant: 'primary' | 'secondary';
  action: FormAction<Analysis>;
}) {
  const form = useAnalysisForm(async (data) => {
    setReanalyzedFrom(id);
    // Si salió bien no vuelve: termina en la página del nuevo.
    const result = await action(data);
    setReanalyzedFrom(null);
    return result;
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
