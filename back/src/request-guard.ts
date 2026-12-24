import type { NextFunction, Request, Response } from 'express';
import type { IncomingHttpHeaders } from 'node:http';
import { ProblemException } from './problem/index.js';

/** Los nombres con los que se llega al back: desde esta máquina y, en Compose, desde `frontend`. */
const KNOWN_HOST = /^(localhost|127\.0\.0\.1|\[::1\]|backend)(:\d+)?$/i;

/**
 * El back no pide sesión, así que cualquier página abierta en el navegador podría usarlo. Un cuerpo JSON a otro origen
 * pide permiso antes (CORS) y el back no lo da; un formulario o un texto plano, no.
 */
export function requestGuard() {
  return (request: Request, _response: Response, next: NextFunction) => {
    const { headers, method } = request;
    // Abrir un link a `/api/docs` desde otro sitio está bien: la página de origen no lee la respuesta.
    const opensLink = method === 'GET' && headers['sec-fetch-mode'] === 'navigate';
    if (!KNOWN_HOST.test(headers.host ?? '') || (isFromAnotherOrigin(headers) && !opensLink)) {
      return next(new ProblemException('cross_site_request'));
    }
    const hasBody = headers['transfer-encoding'] !== undefined || Number(headers['content-length'] ?? 0) > 0;
    if (hasBody && !request.is('application/json')) return next(new ProblemException('unsupported_media_type'));
    next();
  };
}

/** Sin ninguno de los dos encabezados no es un navegador: es el servidor de Next, `curl` o el health de Docker. */
function isFromAnotherOrigin({ 'sec-fetch-site': site, origin, host }: IncomingHttpHeaders): boolean {
  if (site !== undefined) return site !== 'same-origin' && site !== 'none';
  return origin !== undefined && origin.replace(/^https?:\/\//, '') !== host;
}
