import { relayDownload, serverApi } from '@/api/server';

export const dynamic = 'force-dynamic';

/** La cáscara del papel: el `src` del iframe de la vista previa. */
export function GET() {
  return relayDownload(serverApi().GET('/api/cv-preview', { parseAs: 'stream' }));
}

/** El cuerpo del papel, del documento como está en el editor. No cambia nada. */
export async function POST(request: Request) {
  return relayDownload(serverApi().POST('/api/cv-preview', { body: await request.json(), parseAs: 'stream' }));
}
