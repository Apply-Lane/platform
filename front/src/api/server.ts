import 'server-only';
import { notFound } from 'next/navigation';
import { serverConfig } from '../config';
import { createApiClient, type ApiClient } from './client';
import { ApiError, type Problem } from './problem';
import { failure, type ActionResult } from './result';

let client: ApiClient | undefined;

/** Se crea en el primer pedido y no al importar: `next build` no tiene `API_URL`. */
export function serverApi(): ApiClient {
  client ??= createApiClient(serverConfig().apiUrl, (request) => fetch(request, { cache: 'no-store' }));
  return client;
}

interface ApiResponse<T> {
  data?: T;
  error?: unknown;
  response: Response;
}

export async function read<T>(request: Promise<ApiResponse<T>>): Promise<T> {
  const { data, error, response } = await request;
  if (response.status === 404) notFound();
  if (!response.ok || data === undefined) throw new ApiError(response.status, error);
  return data;
}

/** Nunca tira: todo error vuelve como `{ ok: false, error }`. */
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

const FILE_HEADERS = ['content-type', 'content-length', 'content-disposition'];

const UNAVAILABLE: Problem = {
  status: 503,
  code: 'service_unavailable',
  title: 'Servicio no disponible',
  detail: 'El back no respondió.',
};

const BAD_REQUEST: Problem = { status: 400, code: 'bad_request', title: 'Pedido inválido', detail: 'No es un JSON.' };

export function badRequest(): Response {
  return problemResponse(BAD_REQUEST.status, BAD_REQUEST);
}

/** Pasa el archivo a medida que llega, sin cargarlo entero en memoria. El pedido va con `parseAs: 'stream'`. */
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
