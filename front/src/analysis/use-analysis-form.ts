'use client';

import { useRouter } from 'next/navigation';
import type { Analysis } from '@/api/client';
import type { ActionError, FormAction } from '@/api/result';
import { useCvSessions } from '@/cv-editor/cv-sessions';
import { DELETED } from '@/cv-editor/sessions';
import { localToday } from '@/forms/local-today';
import { useActionForm } from '@/forms/use-action-form';

const WRONG_CLOCK = 'La fecha de tu dispositivo no es correcta. Corregila y volvé a intentar.';

/** Pide un análisis con el CV del formulario, con todo guardado, y el día del usuario. */
export function useAnalysisForm(action: FormAction<Analysis>) {
  const sessions = useCvSessions();
  const router = useRouter();
  return useActionForm<Analysis>(
    async (form) => {
      form.set('today', localToday());
      const result = await action(form);
      return result.ok ? result : { ok: false, error: explain(result.error) };
    },
    {
      before: (form) =>
        sessions.whenSaved(String(form.get('cvId')))?.then((error) => {
          // La acción, que es la que refresca, no se llega a mandar.
          if (error?.code === 'not_found') router.refresh();
          return error && explain(error);
        }),
    },
  );
}

function explain(error: ActionError): ActionError {
  // El día lo pone el navegador: no hay un campo para marcar.
  if (error.fields.today) return { ...error, message: WRONG_CLOCK };
  // Si lo borrado es la oferta, `refresh()` reemplaza esta pantalla por la de una página que no existe.
  if (error.code === 'not_found') return { ...error, message: `${DELETED.message} Elegí otro.` };
  return error;
}
