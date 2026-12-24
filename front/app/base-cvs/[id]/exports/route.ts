import { rejectForeignRequest, rejection } from '@/api/request-guard';
import { cancelledBy, serverApi, toResult } from '@/api/server';

/** Más que lo que el back espera al servicio `pdf` (20 s, `back/src/pdf/http-pdf-client.ts`), para mostrar su error. */
const TIMEOUT_MS = 25_000;

/** No es una acción, como el guardado: una exportación lenta trabaría las demás. Responde un `ActionResult`. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const rejected = rejectForeignRequest(request);
  if (rejected) return rejected;
  const body = await request.json().catch(() => undefined);
  if (body === undefined) return rejection({ status: 400, code: 'bad_request', title: 'Pedido inválido' });
  const result = await toResult(
    serverApi().POST('/api/base-cvs/{id}/exports', {
      params: { path: await params },
      body,
      ...cancelledBy(AbortSignal.timeout(TIMEOUT_MS)),
    }),
  );
  return Response.json(result, { headers: { 'cache-control': 'no-store' } });
}
