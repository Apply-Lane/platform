import { describeError, problemOf, type ErrorText, type ProblemCode } from './problem';

export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: ActionError };

export type FormAction<T> = (form: FormData) => Promise<ActionResult<T>>;

/** `code` es `null` si el back no respondió. */
export interface ActionError extends ErrorText {
  code: ProblemCode | null;
}

export function failure(error: unknown): { ok: false; error: ActionError } {
  return { ok: false, error: { ...describeError(error), code: problemOf(error)?.code ?? null } };
}
