import type { Problem } from '@/api/problem';
import { relayDownload, serverApi } from '@/api/server';

const PROBLEM_HEADERS = { 'content-type': 'application/problem+json' };
const BAD_REQUEST: Problem = { status: 400, code: 'bad_request', title: 'Pedido inválido', detail: 'No es un JSON.' };

export const dynamic = 'force-dynamic';

/** La cáscara del papel: el `src` del iframe de la vista previa. */
export function GET() {
  return relayDownload(serverApi().GET('/api/cv-preview', { parseAs: 'stream' }));
}

/** El cuerpo del papel, del documento como está en el editor. No cambia nada. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => undefined);
  if (body === undefined) return Response.json(BAD_REQUEST, { status: 400, headers: PROBLEM_HEADERS });
  return relayDownload(serverApi().POST('/api/cv-preview', { body, parseAs: 'stream' }));
}
