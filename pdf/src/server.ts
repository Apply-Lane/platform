import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { log } from './log.ts';
import { Queue, QueueFullError } from './queue.ts';

export interface Printer {
  /** Cuando `signal` se aborta, deja de trabajar y rechaza. */
  print(html: string, signal: AbortSignal): Promise<Uint8Array>;
  /** Rechaza si no puede imprimir. */
  check(): Promise<void>;
  close(): Promise<void>;
}

export interface Limits {
  concurrency: number;
  maxQueued: number;
  /** Desde que llega el pedido, con la espera en la cola incluida. */
  timeoutMs: number;
  maxHtmlBytes: number;
}

export const LIMITS: Limits = { concurrency: 2, maxQueued: 16, timeoutMs: 15_000, maxHtmlBytes: 2_000_000 };

const RETRY_AFTER_SECONDS = 5;

class HtmlTooLargeError extends Error {}
class TimeoutError extends Error {}
class ClientGoneError extends Error {}

export function createPdfServer(printer: Printer, limits: Limits): Server {
  const queue = new Queue(limits.concurrency, limits.maxQueued);

  return createServer((request, response) => {
    if (request.method === 'POST' && request.url === '/pdf') void print(request, response);
    else if (request.method === 'GET' && request.url === '/health') void health(response);
    else response.writeHead(404).end();
  });

  async function print(request: IncomingMessage, response: ServerResponse) {
    const startedAt = performance.now();
    const durationMs = () => Math.round(performance.now() - startedAt);
    const job = new AbortController();
    const timer = setTimeout(() => job.abort(new TimeoutError()), limits.timeoutMs);
    response.on('close', () => {
      clearTimeout(timer);
      job.abort(new ClientGoneError());
    });

    try {
      const html = await untilAborted(readHtml(request, limits.maxHtmlBytes), job.signal);
      const pdf = await untilAborted(
        queue.run(() => printer.print(html, job.signal), job.signal),
        job.signal,
      );
      response.writeHead(200, { 'content-type': 'application/pdf', 'content-length': pdf.byteLength }).end(pdf);
      log('log', 'PDF impreso', { durationMs: durationMs(), pdfBytes: pdf.byteLength });
    } catch (error) {
      const { status, message, headers } = describe(error);
      if (status === 500) log('error', message, { durationMs: durationMs(), stack: (error as Error).stack });
      else log('warn', message, { durationMs: durationMs(), status });
      if (!response.destroyed) response.writeHead(status, headers).end();
    }
  }

  async function health(response: ServerResponse) {
    try {
      await printer.check();
      response
        .writeHead(200, { 'content-type': 'application/json' })
        .end(JSON.stringify({ status: 'ok', printing: queue.active, waiting: queue.waiting }));
    } catch (error) {
      log('error', 'Chrome no responde', { cause: String(error) });
      response.writeHead(503).end();
    }
  }
}

function describe(error: unknown): { status: number; message: string; headers?: Record<string, string> } {
  if (error instanceof HtmlTooLargeError) return { status: 413, message: 'HTML demasiado grande' };
  if (error instanceof QueueFullError)
    return { status: 503, message: 'Cola llena', headers: { 'retry-after': String(RETRY_AFTER_SECONDS) } };
  if (error instanceof TimeoutError) return { status: 504, message: 'Tiempo agotado' };
  if (error instanceof ClientGoneError) return { status: 499, message: 'El cliente cortó el pedido' };
  return { status: 500, message: 'No se pudo imprimir' };
}

/** Lee el cuerpo hasta el final aunque se pase: si se corta antes, el cliente ve un corte y no el 413. */
async function readHtml(request: IncomingMessage, maxBytes: number): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size <= maxBytes) chunks.push(chunk);
  }
  if (size > maxBytes) throw new HtmlTooLargeError();
  return Buffer.concat(chunks).toString('utf8');
}

/** Rechaza apenas se aborta, sin esperar a que `work` termine de limpiar. */
function untilAborted<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    work.then(resolve, reject);
  });
}
