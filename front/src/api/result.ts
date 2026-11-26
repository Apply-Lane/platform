import { ApiError, describeError, isProblem, type ErrorText, type ProblemCode } from './problem';

/**
 * Lo que una acción (`'use server'`) le devuelve a la pantalla: salió bien con
 * los datos que respondió el back, o salió mal con el error listo para
 * mostrar. Una acción no tira por un error del back: lo devuelve acá.
 */
export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: ActionError };

/** Una acción que recibe un formulario. Es lo que espera `useActionForm`. */
export type FormAction<T> = (form: FormData) => Promise<ActionResult<T>>;

/**
 * El error de una acción: los textos de `describeError` (general y por campo)
 * y el `code` del back, para la pantalla que tiene que decidir algo según el
 * error (por ejemplo, `conflict`). `code` es `null` si el back no respondió.
 */
export interface ActionError extends ErrorText {
  code: ProblemCode | null;
}

/**
 * El resultado fallido para lo que haya fallado: un `ApiError`, el error del
 * back tal como llegó o lo que tiró `fetch`.
 */
export function failure(error: unknown): { ok: false; error: ActionError } {
  const problem = error instanceof ApiError ? error.body : error;
  return { ok: false, error: { ...describeError(error), code: isProblem(problem) ? problem.code : null } };
}
