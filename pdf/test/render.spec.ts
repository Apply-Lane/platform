import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readPdf, startService, type Service } from './service.ts';

describe('POST /pdf', () => {
  let service: Service;

  beforeAll(async () => {
    service = await startService();
  });

  afterAll(() => service.stop());

  it('devuelve el HTML impreso como PDF, con su texto, su idioma y el tamaño de su @page', async () => {
    const response = await service.print(`<!doctype html>
      <html lang="es">
        <head><title>CV</title><style>@page { size: A4; margin: 0 }</style></head>
        <body><h1>Experiencia</h1><p>Diseñó el catálogo — año 2024</p></body>
      </html>`);

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('application/pdf');
    const pdf = await readPdf(response);
    expect(pdf.pages).toEqual([{ text: 'Experiencia Diseñó el catálogo — año 2024', width: 595, height: 842 }]);
    expect(pdf.language).toBe('es');
    expect(pdf.tagged).toBe(true);
    expect(pdf.outline).toEqual(['Experiencia']);
  });
});
