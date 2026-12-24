'use client';

import type { Analysis } from '@/api/client';
import type { FormAction } from '@/api/result';
import { localToday } from '@/forms/local-today';
import { useActionForm } from '@/forms/use-action-form';

const WRONG_CLOCK = 'La fecha de tu dispositivo no es correcta. Corregila y volvé a intentar.';

/** Pide un análisis con el CV del formulario y el día del usuario. */
export function useAnalysisForm(action: FormAction<Analysis>) {
  return useActionForm<Analysis>(async (form) => {
    form.set('today', localToday());
    const result = await action(form);
    if (result.ok || !result.error.fields.today) return result;
    // El día lo pone el navegador: no hay un campo para marcar.
    return { ok: false, error: { ...result.error, message: WRONG_CLOCK } };
  });
}
