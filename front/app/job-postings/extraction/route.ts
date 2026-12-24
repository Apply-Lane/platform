import { rejectForeignRequest, rejection } from '@/api/request-guard';
import { cancelledBy, serverApi, toResult } from '@/api/server';

export const dynamic = 'force-dynamic';

/**
 * No es una acción: Next las despacha de a una, y «Guardar» esperaría al LLM. Responde un `ActionResult`, como ellas.
 * No cambia nada: solo le pide los datos al LLM.
 */
export async function POST(request: Request) {
  const rejected = rejectForeignRequest(request);
  if (rejected) return rejected;

  let body: { text: string; today: string };
  try {
    const { text, today } = await request.json();
    body = { text, today };
  } catch {
    return rejection({ status: 400, code: 'bad_request', title: 'Pedido inválido' });
  }
  const result = await toResult(
    serverApi().POST('/api/job-postings/extraction', {
      body,
      // Si el navegador corta, se corta también el pedido al back, que corta el del proveedor.
      ...cancelledBy(request.signal),
    }),
    request.signal,
  );
  return Response.json(result, { headers: { 'cache-control': 'no-store' } });
}
