import { readFile } from 'node:fs/promises';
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

  it('usa las fuentes embebidas como data:', async () => {
    const font = await readFile(
      new URL('../node_modules/pdfjs-dist/standard_fonts/LiberationSans-Regular.ttf', import.meta.url),
      'base64',
    );

    const response = await service.print(`<!doctype html>
      <style>@font-face { font-family: Embedded; src: url("data:font/ttf;base64,${font}") }</style>
      <p style="font-family: Embedded, serif">Contenido del CV</p>`);

    const pdf = await readPdf(response);
    expect(pdf.fonts).toEqual([expect.stringMatching(/LiberationSans$/)]);
  });

  it('conserva los links', async () => {
    const response = await service.print(`<!doctype html>
      <a href="https://example.com/perfil">example.com/perfil</a> <a href="mailto:ana@example.com">ana@example.com</a>`);

    expect((await readPdf(response)).links).toEqual(['https://example.com/perfil', 'mailto:ana@example.com']);
  });
});
