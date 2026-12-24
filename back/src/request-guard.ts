import type { NextFunction, Request, Response } from 'express';
import { ProblemException } from './problem/index.js';

/**
 * El back no pide sesión, así que cualquier página abierta en el navegador podría usarlo. Un cuerpo JSON a otro origen
 * pide permiso antes (CORS) y el back no lo da; un formulario o un texto plano, no.
 */
export function requestGuard() {
  return (request: Request, _response: Response, next: NextFunction) => {
    const { headers, method } = request;
    // Abrir un link a `/api/docs` desde otro sitio está bien: la página de origen no lee la respuesta.
    const opensLink = method === 'GET' && headers['sec-fetch-mode'] === 'navigate';
    if (headers['sec-fetch-site'] === 'cross-site' && !opensLink) {
      return next(new ProblemException('cross_site_request'));
    }
    const hasBody = headers['transfer-encoding'] !== undefined || Number(headers['content-length'] ?? 0) > 0;
    if (hasBody && !request.is('application/json')) return next(new ProblemException('unsupported_media_type'));
    next();
  };
}
