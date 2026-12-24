import type { LlmRequest } from './llm-client.js';

/** Junta la cancelación de quien llama con su tiempo máximo: uno solo cubre esperas y reintentos. */
export function requestSignal({ signal, timeoutMs }: Pick<LlmRequest<unknown>, 'signal' | 'timeoutMs'>): AbortSignal {
  return AbortSignal.any([
    ...(signal ? [signal] : []),
    ...(timeoutMs === undefined ? [] : [AbortSignal.timeout(timeoutMs)]),
  ]);
}

/** `AbortSignal.timeout` corta con un `TimeoutError`: así se distingue de una cancelación. */
export function abortCode({ reason }: AbortSignal): 'timeout' | 'cancelled' {
  return reason instanceof DOMException && reason.name === 'TimeoutError' ? 'timeout' : 'cancelled';
}
