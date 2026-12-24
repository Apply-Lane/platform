import type { FieldProblem } from './editor-context';

/** Sin `role="alert"`, para no interrumpir a quien tipea, y siempre presente, para que se anuncie el cambio. */
export function FieldProblemText({ id, problem }: { id: string; problem: FieldProblem | undefined }) {
  return (
    <p
      id={id}
      aria-live="polite"
      className={`body-6 empty:-mt-50 ${problem?.isSaved ? 'text-text-warning' : 'text-text-error'}`}
    >
      {problem?.message}
    </p>
  );
}
