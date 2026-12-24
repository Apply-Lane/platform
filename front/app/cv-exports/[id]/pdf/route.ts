import { relayDownload, serverApi } from '@/api/server';

export const dynamic = 'force-dynamic';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  return relayDownload(
    serverApi().GET('/api/cv-exports/{id}/pdf', { params: { path: await params }, parseAs: 'stream' }),
  );
}
