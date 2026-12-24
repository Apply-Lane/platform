'use client';

import { useId, useState } from 'react';
import type { Analysis, BaseCvSummary } from '@/api/client';
import type { ActionError, FormAction } from '@/api/result';
import { SelectField } from '@/forms/fields';
import { LANGUAGE_NAMES } from '@/forms/language';
import { Button } from '@/ui/button';
import { InlineError } from '@/ui/inline-error';
import { useAnalysisForm } from './use-analysis-form';

export function AnalyzeForm({
  baseCvs,
  hasText,
  solved,
  action,
}: {
  baseCvs: BaseCvSummary[];
  /** Una oferta sin texto no se puede analizar. */
  hasText: boolean;
  /** Un error que ya se corrigió en otra parte de la pantalla: deja de mostrarse. */
  solved?: ActionError;
  action: FormAction<Analysis>;
}) {
  const form = useAnalysisForm(action);
  const reasonId = useId();
  const [chosen, setChosen] = useState('');
  // Si el elegido se borró en otra pestaña, el navegador seleccionaría otro sin avisar.
  const exists = baseCvs.some(({ id }) => id === chosen);
  const cvId = exists ? chosen : baseCvs.length === 1 ? baseCvs[0]!.id : '';

  return (
    <form onSubmit={form.onSubmit} noValidate className="flex flex-col gap-200">
      <div className="max-w-[420px]">
        <SelectField
          form={form}
          name="cvId"
          label="CV base"
          value={cvId}
          onChange={(event) => setChosen(event.target.value)}
        >
          {baseCvs.length > 1 && (
            <option value="" disabled>
              Elegí un CV base
            </option>
          )}
          {baseCvs.map(({ id, name, language }) => (
            <option key={id} value={id}>
              {name} ({LANGUAGE_NAMES[language].toLowerCase()})
            </option>
          ))}
        </SelectField>
      </div>
      <div className="flex flex-wrap items-center gap-x-200 gap-y-100">
        <Button
          type="submit"
          disabled={!hasText}
          aria-disabled={form.pending}
          aria-describedby={hasText ? undefined : reasonId}
        >
          {form.pending ? 'Analizando oferta' : 'Analizar oferta'}
        </Button>
        {!hasText && (
          <p id={reasonId} className="body-6 text-text-tertiary">
            Esta oferta no tiene texto. Para analizarla, cargala de nuevo con el texto.
          </p>
        )}
        <InlineError>{form.error !== solved && form.error?.message}</InlineError>
      </div>
    </form>
  );
}
