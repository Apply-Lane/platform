import { rejectForeignRequest, rejection } from '@/api/request-guard';
import { cancelledBy, relayDownload, serverApi } from '@/api/server';

export const dynamic = 'force-dynamic';

/** La cáscara del papel: el `src` del iframe de la vista previa. */
export function GET() {
  return relayDownload(serverApi().GET('/api/cv-preview', { parseAs: 'stream' }));
}

/** El cuerpo del papel, del documento como está en el editor. No cambia nada. */
export async function POST(request: Request) {
  const rejected = rejectForeignRequest(request);
  if (rejected) return rejected;
  const body = await request.json().catch(() => undefined);
  if (body === undefined) return rejection({ status: 400, code: 'bad_request', title: 'Pedido inválido' });
  return relayDownload(
    serverApi().POST('/api/cv-preview', { body, parseAs: 'stream', ...cancelledBy(request.signal) }),
    request.signal,
  );
}
