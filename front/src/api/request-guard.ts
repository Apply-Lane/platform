import 'server-only';
import { isKnownHost } from './known-host';
import { ApiError, type Problem } from './problem';
import { failure } from './result';

/**
 * Next chequea el origen de las acciones, no el de un route handler. El que gasta tokens de la key del usuario atiende
 * solo a la app, con el criterio de `back/src/request-guard.ts`. Devuelve el rechazo, o `null` si puede seguir.
 */
export function rejectForeignRequest(request: Request): Response | null {
  if (isForeignRequest(request)) return rejectForeign();
  if (!/^application\/json\b/i.test(request.headers.get('content-type') ?? '')) {
    return rejection({ status: 415, code: 'unsupported_media_type', title: 'Formato no admitido' });
  }
  return null;
}

export function isForeignRequest({ headers }: Request): boolean {
  return !isKnownHost(headers) || isFromAnotherOrigin(headers);
}

export const rejectForeign = () =>
  rejection({ status: 403, code: 'cross_site_request', title: 'Pedido de otro sitio' });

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
