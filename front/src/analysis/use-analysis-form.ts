'use client';

import type { Analysis } from '@/api/client';
import type { FormAction } from '@/api/result';
import { localToday } from '@/forms/local-today';
import { useActionForm } from '@/forms/use-action-form';

const NO_CV = 'Elegí un CV base.';

/** Pide un análisis con el CV elegido y el día del usuario. */
export function useAnalysisForm(action: FormAction<Analysis>) {
  return useActionForm<Analysis>(async (form) => {
    if (!form.get('cvId')) {
      return { ok: false, error: { code: 'validation_failed', message: '', fields: { cvId: NO_CV } } };
    }
    form.set('today', localToday());
    return action(form);
  });
}
