import { Controller, Module, Post, StreamableFile, type INestApplication } from '@nestjs/common';
import { createServer, type RequestListener, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { createApp } from '../src/app.js';
import { HttpPdfClient } from '../src/pdf/http-pdf-client.js';
import { PdfClient, PdfModule } from '../src/pdf/index.js';
import { ProblemException } from '../src/problem/index.js';

const HTML = '<!doctype html><html lang="es"><p>Diseñó el catálogo</p></html>';

@Controller('probe')
class ProbeController {
  constructor(private readonly pdf: PdfClient) {}

  @Post('pdf')
  async print() {
    return new StreamableFile(await this.pdf.print(HTML), { type: 'application/pdf' });
  }
}

@Module({ imports: [AppModule, PdfModule], controllers: [ProbeController] })
class ProbeModule {}

describe('PDF', () => {
  let app: INestApplication;
  let service: Server | undefined;

  /** Hace de servicio `pdf`: los tests del back no llaman al contenedor real (ADR-0006, decisión 7). */
  const startService = async (answer: RequestListener) => {
    service = createServer(answer);
    await new Promise<void>((resolve) => service!.listen(0, '127.0.0.1', resolve));
    return `http://127.0.0.1:${(service.address() as AddressInfo).port}`;
  };

  const print = async (pdfUrl: string) => {
    vi.stubEnv('PDF_URL', pdfUrl);
    app = await createApp(ProbeModule);
    await app.init();
    return request(app.getHttpServer()).post('/api/probe/pdf').buffer();
  };

  afterEach(async () => {
    vi.unstubAllEnvs();
    await app.close();
    service?.closeAllConnections();
    service?.close();
    service = undefined;
  });

  it('manda el HTML al servicio y devuelve el PDF tal cual', async () => {
    const received: { method?: string; url?: string; type?: string; body: string }[] = [];
    const pdf = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x00, 0xff, 0x80]);
    const url = await startService(async (req, res) => {
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(chunk as Buffer);
      received.push({
        method: req.method,
        url: req.url,
        type: req.headers['content-type'],
        body: Buffer.concat(chunks).toString('utf8'),
      });
      res.writeHead(200, { 'content-type': 'application/pdf' }).end(pdf);
    });

    const response = await print(url);

    expect(response.status).toBe(201);
    expect(response.body).toEqual(pdf);
    expect(received).toEqual([{ method: 'POST', url: '/pdf', type: 'text/html; charset=utf-8', body: HTML }]);
  });

  it('con el servicio caído responde 503 pdf_unavailable', async () => {
    const url = await startService(() => {});
    service!.close();

    const response = await print(url);

    expect(response.status).toBe(503);
    expect(response.body).toMatchObject({ status: 503, code: 'pdf_unavailable' });
  });

  it.each([
    ['tiene la cola llena', 503, 503, 'pdf_busy'],
    ['agota su tiempo', 504, 504, 'pdf_timeout'],
    ['rechaza el HTML por grande', 413, 413, 'pdf_too_large'],
    ['falla al imprimir', 500, 503, 'pdf_unavailable'],
  ])('si el servicio %s (%i) responde %i %s', async (_, serviceStatus, status, code) => {
    const url = await startService((_req, res) => void res.writeHead(serviceStatus).end());

    const response = await print(url);

    expect(response.status).toBe(status);
    expect(response.body).toMatchObject({ status, code });
  });

  it('si el servicio no contesta, deja de esperar y tira pdf_timeout', async () => {
    const url = await startService(() => {});
    app = await createApp();

    const failure = await new HttpPdfClient(url, 100).print(HTML).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(ProblemException);
    expect((failure as ProblemException).getResponse().code).toBe('pdf_timeout');
  });

  it('si el servicio corta la respuesta por la mitad responde 503 y no un PDF roto', async () => {
    const url = await startService((_req, res) => {
      res.writeHead(200, { 'content-type': 'application/pdf', 'content-length': 1000 });
      res.write('%PDF-1.4', () => res.destroy());
    });

    const response = await print(url);

    expect(response.status).toBe(503);
    expect(response.body.code).toBe('pdf_unavailable');
  });

  it('con PDF_URL en `fake` devuelve siempre el mismo PDF para el mismo HTML, sin red', async () => {
    const first = await print('fake');
    const second = await request(app.getHttpServer()).post('/api/probe/pdf').buffer();

    expect(first.status).toBe(201);
    expect(first.body.subarray(0, 5).toString()).toBe('%PDF-');
    expect(second.body).toEqual(first.body);
  });
});
