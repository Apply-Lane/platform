import 'server-only';
import { notFound } from 'next/navigation';
import { serverConfig } from '../config';
import { createApiClient, type ApiClient } from './client';
import { ApiError, type Problem } from './problem';
import { failure, type ActionResult } from './result';

let client: ApiClient | undefined;

/**
 * Cliente de la API para componentes de servidor. El front habla con el
 * contenedor `backend` por la red interna de Compose; el navegador nunca llama
 * al back directamente. Se crea en el primer pedido y no al importar, para que
 * `next build` no necesite `API_URL`.
 */
export function serverApi(): ApiClient {
  client ??= createApiClient(serverConfig().apiUrl, (request) => fetch(request, { cache: 'no-store' }));
  return client;
}

/** Lo que devuelve un pedido de `openapi-fetch`: los datos o el error del back, y la respuesta. */
interface ApiResponse<T> {
  data?: T;
  error?: unknown;
  response: Response;
}

/**
 * Lectura para un componente de servidor: `await read(serverApi().GET(...))`
 * devuelve los datos. Si el back responde 404, la pantalla muestra «no
 * encontrado» (`app/not-found.tsx`). Con otro error falla con un `ApiError`, y
 * si el back no responde, con lo que tiró `fetch`: los dos terminan en la
 * página de error de la app (`app/error.tsx`), que ofrece reintentar.
 */
export async function read<T>(request: Promise<ApiResponse<T>>): Promise<T> {
  const { data, error, response } = await request;
  if (response.status === 404) notFound();
  if (!response.ok || data === undefined) throw new ApiError(response.status, error);
  return data;
}

/**
 * Mutación desde una acción: `return toResult(serverApi().POST(...))`. Nunca
 * tira: un error del back, o que el back no responda, vuelve como
 * `{ ok: false, error }` con el texto para la pantalla. Lo inesperado (el back
 * no respondió) además queda en el log del servidor, porque al navegador solo
 * le llega el texto.
 */
export async function toResult<T>(request: Promise<ApiResponse<T>>): Promise<ActionResult<T>> {
  try {
    const { data, error, response } = await request;
    if (!response.ok) return failure(new ApiError(response.status, error));
    // Con una respuesta sin cuerpo (204), `data` es `undefined`: el endpoint que responde así no usa `data`.
    return { ok: true, data: data as T };
  } catch (error) {
    console.error('El pedido al back no tuvo respuesta:', error);
    return failure(error);
  }
}

/** Las cabeceras del archivo que llegan al navegador. El resto de las del back no sale. */
const FILE_HEADERS = ['content-type', 'content-length', 'content-disposition'];

const UNAVAILABLE: Problem = {
  status: 503,
  code: 'service_unavailable',
  title: 'Servicio no disponible',
  detail: 'El back no respondió.',
};

/**
 * Descarga desde un route handler (`route.ts`):
 * `return relayDownload(serverApi().GET(..., { parseAs: 'stream' }))`. Pasa al
 * navegador el archivo a medida que llega del back, sin cargarlo entero en
 * memoria y sin caché. Si el back responde con error, lo pasa con su estado y
 * su cuerpo; si no responde, contesta 503. En los dos casos el cuerpo es un
 * error de la API, que `useDownload` muestra con `describeError`.
 */
export async function relayDownload(request: Promise<ApiResponse<ReadableStream | null>>): Promise<Response> {
  let outcome: ApiResponse<ReadableStream | null>;
  try {
    outcome = await request;
  } catch (error) {
    console.error('El pedido al back no tuvo respuesta:', error);
    return problemResponse(UNAVAILABLE.status, UNAVAILABLE);
  }

  const { data, error, response } = outcome;
  if (!response.ok) return problemResponse(response.status, error ?? null);

  const headers = new Headers({ 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
  for (const name of FILE_HEADERS) {
    const value = response.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(data ?? null, { status: 200, headers });
}

function problemResponse(status: number, body: unknown): Response {
  return Response.json(body, { status, headers: { 'content-type': 'application/problem+json' } });
}
