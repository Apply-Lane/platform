import { badRequest, relayDownload, serverApi } from '@/api/server';

const TIMEOUT_MS = 10_000;

/**
 * El guardado automático del editor. Que sea `PUT` importa: desde otro sitio el navegador pide permiso antes (CORS), y
 * acá nadie lo da.
 */
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const body = await request.json().catch(() => undefined);
  if (body === undefined) return badRequest();
  return relayDownload(
    serverApi().PUT('/api/base-cvs/{id}/content', {
      params: { path: await params },
      body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
      parseAs: 'stream',
    }),
  );
}
