import 'server-only';
import { ApiError, type Problem } from './problem';
import { failure } from './result';

/** Compose publica el front solo en esta máquina. Otro nombre es una página ajena que apunta su dominio acá. */
const KNOWN_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;

/**
 * Next chequea el origen de las acciones, no el de un route handler. El que gasta tokens de la key del usuario atiende
 * solo a la app, con el criterio de `back/src/request-guard.ts`. Devuelve el rechazo, o `null` si puede seguir.
 */
export function rejectForeignRequest({ headers }: Request): Response | null {
  if (!KNOWN_HOST.test(headers.get('host') ?? '') || isFromAnotherOrigin(headers)) {
    return rejection({ status: 403, code: 'cross_site_request', title: 'Pedido de otro sitio' });
  }
  if (!/^application\/json\b/i.test(headers.get('content-type') ?? '')) {
    return rejection({ status: 415, code: 'unsupported_media_type', title: 'Formato no admitido' });
  }
  return null;
}

export function rejection(problem: Omit<Problem, 'detail'>): Response {
  const body = failure(new ApiError(problem.status, { ...problem, detail: problem.title }));
  return Response.json(body, { status: problem.status });
}

function isFromAnotherOrigin(headers: Headers): boolean {
  const site = headers.get('sec-fetch-site');
  if (site) return site !== 'same-origin';
  const origin = headers.get('origin');
  return origin !== null && origin.replace(/^https?:\/\//, '') !== headers.get('host');
}
