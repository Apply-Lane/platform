'use client';

import { unstable_rethrow } from 'next/navigation';
import { createContext, use, useId, type ReactNode } from 'react';
import type { Analysis } from '@/api/client';
import type { FormAction } from '@/api/result';
import { Button } from '@/ui/button';
import { InlineError } from '@/ui/inline-error';
import { setReanalyzedFrom } from './analysis-updated';
import { useAnalysisForm } from './use-analysis-form';

const ReanalyzeContext = createContext<{ id: string; pending: boolean; error?: string } | null>(null);

/**
 * El formulario de «Volver a analizar». Envuelve toda la pantalla porque el botón cambia de lugar si el CV cambió, y
 * eso puede pasar mientras se analiza.
 */
export function ReanalyzeForm({
  analysis: { cvId, createdAt },
  action,
  children,
}: {
  analysis: Pick<Analysis, 'cvId' | 'createdAt'>;
  action: FormAction<Analysis>;
  children: ReactNode;
}) {
  const id = useId();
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
    <ReanalyzeContext value={{ id, pending: form.pending, error: form.error?.message }}>
      <form id={id} onSubmit={form.onSubmit} hidden>
        <input type="hidden" name="cvId" value={cvId} />
      </form>
      {children}
    </ReanalyzeContext>
  );
}

/** Agrega un análisis nuevo con el mismo CV: el anterior queda guardado (D02, #68, pregunta 12, a confirmar). */
export function Reanalyze({ variant }: { variant: 'primary' | 'secondary' }) {
  const form = use(ReanalyzeContext);
  if (!form) throw new Error('Reanalyze va adentro de ReanalyzeForm.');
  return (
    <div className="flex flex-col items-start gap-100">
      <Button type="submit" form={form.id} variant={variant} aria-disabled={form.pending}>
        {form.pending ? 'Analizando' : 'Volver a analizar'}
      </Button>
      <InlineError>{form.error}</InlineError>
    </div>
  );
}
