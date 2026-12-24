import { Logger } from '@nestjs/common';
import { ProblemException } from '../problem/index.js';
import { PdfClient } from './pdf-client.js';

/** Más que el máximo por pedido del servicio (15 s, `pdf/src/server.ts`), para recibir su respuesta y no cortar antes. */
const TIMEOUT_MS = 20_000;

const PROBLEM_BY_STATUS = { 413: 'pdf_too_large', 503: 'pdf_busy', 504: 'pdf_timeout' } as const;

/** Habla con el contenedor `pdf`. */
export class HttpPdfClient extends PdfClient {
  private readonly logger = new Logger('Pdf');
  private readonly url: URL;

  constructor(
    baseUrl: string,
    private readonly timeoutMs = TIMEOUT_MS,
  ) {
    super();
    this.url = new URL('/pdf', baseUrl);
  }

  override async print(html: string): Promise<Uint8Array<ArrayBuffer>> {
    const startedAt = performance.now();
    const fail = (code: ConstructorParameters<typeof ProblemException>[0], data: Record<string, unknown>) => {
      this.logger.warn('No se pudo generar el PDF', {
        code,
        durationMs: Math.round(performance.now() - startedAt),
        ...data,
      });
      return new ProblemException(code);
    };

    try {
      const response = await fetch(this.url, {
        method: 'POST',
        headers: { 'content-type': 'text/html; charset=utf-8' },
        body: html,
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      if (response.ok) return new Uint8Array(await response.arrayBuffer());
      const { status } = response;
      throw fail(PROBLEM_BY_STATUS[status as keyof typeof PROBLEM_BY_STATUS] ?? 'pdf_unavailable', { status });
    } catch (error) {
      if (error instanceof ProblemException) throw error;
      if (error instanceof DOMException && error.name === 'TimeoutError') throw fail('pdf_timeout', {});
      const cause = error instanceof Error && error.cause instanceof Error ? error.cause : error;
      throw fail('pdf_unavailable', { cause: String(cause) });
    }
  }
}
