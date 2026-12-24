import { rejectForeignRequest, rejection } from '@/api/request-guard';
import { cancelledBy, serverApi, toResult } from '@/api/server';

const TIMEOUT_MS = 10_000;

/** El guardado automático del editor. Responde un `ActionResult`, como una acción. */
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const rejected = rejectForeignRequest(request);
  if (rejected) return rejected;
  const body = await request.json().catch(() => undefined);
  if (body === undefined) return rejection({ status: 400, code: 'bad_request', title: 'Pedido inválido' });
  const result = await toResult(
    serverApi().PUT('/api/base-cvs/{id}/content', {
      params: { path: await params },
      body,
      // No se corta con `request.signal`: cerrar la pestaña no anula un guardado que ya salió.
      ...cancelledBy(AbortSignal.timeout(TIMEOUT_MS)),
    }),
  );
  return Response.json(result, { headers: { 'cache-control': 'no-store' } });
}
