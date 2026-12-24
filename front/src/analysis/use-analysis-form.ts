'use client';

import type { Analysis } from '@/api/client';
import type { FormAction } from '@/api/result';
import { localToday } from '@/forms/local-today';
import { useActionForm } from '@/forms/use-action-form';

/** Pide un análisis con el CV del formulario y el día del usuario. */
export function useAnalysisForm(action: FormAction<Analysis>) {
  return useActionForm<Analysis>((form) => {
    form.set('today', localToday());
    return action(form);
  });
}
