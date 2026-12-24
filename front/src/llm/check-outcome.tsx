import type { ActionError } from '@/api/result';
import { describeError, type Problem } from '@/api/problem';
import { InlineError } from '@/ui/inline-error';

export interface Outcome {
  works: string;
  problem: Problem | null;
  /** Va antes del motivo si la prueba falló. */
  failed?: string;
}

/** Cómo terminó lo último que se envió, al lado de los botones. */
export function CheckOutcome({
  outcome,
  error,
}: {
  outcome: Outcome | undefined;
  error: Pick<ActionError, 'message'> | undefined;
}) {
  return (
    <div className="min-w-0">
      <p role="status" className="body-6 text-text-secondary">
        {outcome && !outcome.problem && outcome.works}
      </p>
      <InlineError>
        {outcome?.problem
          ? [outcome.failed, describeError(outcome.problem).message].filter(Boolean).join(' ')
          : !outcome && error?.message}
      </InlineError>
    </div>
  );
}

/** El LLM falló al guardar: con otra conexión activa, el back no la reemplaza. */
export function notSaved(error: ActionError | undefined): Pick<ActionError, 'message'> | undefined {
  if (!error?.code?.startsWith('llm_') || error.code === 'llm_settings_changed') return error;
  return { message: `No se guardó: sigue la conexión que había. ${error.message}` };
}
