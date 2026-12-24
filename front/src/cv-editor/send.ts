import { failure, type ActionResult } from '@/api/result';

/** Un pedido a un route handler que responde un `ActionResult`. Nunca tira: sin respuesta, no se sabe si se hizo. */
export async function send<T>(
  method: 'POST' | 'PUT',
  url: string,
  body: unknown,
  timeoutMs: number,
): Promise<ActionResult<T>> {
  try {
    const response = await fetch(url, {
      method,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    return (await response.json()) as ActionResult<T>;
  } catch (error) {
    return failure(new TypeError('El pedido no tuvo respuesta', { cause: error }));
  }
}
