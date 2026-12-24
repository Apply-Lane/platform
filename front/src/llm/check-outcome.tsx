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
export function CheckOutcome({ outcome, error }: { outcome: Outcome | undefined; error: ActionError | undefined }) {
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
