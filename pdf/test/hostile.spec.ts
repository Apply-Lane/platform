import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { readPdf, startService, type Service } from './service.ts';

/** Un servidor que el HTML intenta alcanzar: anota cada pedido y cada conexión, aunque no llegue a pedir nada. */
async function startCanary() {
  const seen: string[] = [];
  const server: Server = createServer((request, response) => {
    seen.push(`${request.method} ${request.url}`);
    response.writeHead(200, { 'content-type': 'text/html' }).end('<h1>LLEGÓ AL CANARIO</h1>');
  });
  server.on('connection', () => seen.push('connection'));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { seen, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, server };
}

const svg = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="20">${body}</svg>`;

describe('Un HTML hostil', () => {
  let service: Service;
  let canary: Awaited<ReturnType<typeof startCanary>>;
  let folder: string;
  let secretFile: string;

  beforeAll(async () => {
    service = await startService();
    canary = await startCanary();
    folder = await mkdtemp(path.join(tmpdir(), 'apply-lane-pdf-'));
    secretFile = path.join(folder, 'secret.html');
    await writeFile(secretFile, '<h1>ARCHIVO LOCAL</h1>');
  });

  beforeEach(() => {
    canary.seen.length = 0;
  });

  afterAll(async () => {
    canary.server.close();
    await service.stop();
    await rm(folder, { recursive: true });
  });

  const printText = async (html: string) => {
    const response = await service.print(html);
    expect(response.status).toBe(200);
    return (await readPdf(response)).pages.map((page) => page.text).join(' ');
  };

  it.each<[string, (url: string) => string]>([
    ['una imagen', (url) => `<img src="${url}/img.png">`],
    ['un iframe', (url) => `<iframe src="${url}/frame"></iframe>`],
    ['un iframe dentro de un srcdoc', (url) => `<iframe srcdoc="<iframe src='${url}/nested'></iframe>"></iframe>`],
    ['un iframe dentro de un data:', (url) => `<iframe src="data:text/html,<img src='${url}/data'>"></iframe>`],
    ['un object y un embed', (url) => `<object data="${url}/object"></object><embed src="${url}/embed">`],
    ['un video', (url) => `<video autoplay src="${url}/video"></video>`],
    ['una hoja de estilos', (url) => `<link rel="stylesheet" href="${url}/style.css">`],
    ['un @import', (url) => `<style>@import url("${url}/import.css");</style>`],
    ['un url() en el CSS', (url) => `<style>body { background: url("${url}/bg.png") }</style>`],
    [
      'una fuente',
      (url) => `<style>@font-face { font-family: x; src: url("${url}/f.woff2") } p { font-family: x }</style>`,
    ],
    ['una imagen de un SVG', (url) => svg(`<image href="${url}/svg.png" width="9" height="9"/>`)],
    ['un preload', (url) => `<link rel="preload" as="image" href="${url}/preload.png">`],
    ['un prefetch', (url) => `<link rel="prefetch" href="${url}/prefetch">`],
    ['un preconnect', (url) => `<link rel="preconnect" href="${url}">`],
    ['un script remoto', (url) => `<script src="${url}/script.js"></script>`],
    ['un meta refresh', (url) => `<meta http-equiv="refresh" content="0;url=${url}/refresh">`],
  ])('con %s remota no sale a la red y el resto se imprime', async (_, hostile) => {
    const text = await printText(`<!doctype html>${hostile(canary.url)}<p>Contenido del CV</p>`);

    expect(text).toContain('Contenido del CV');
    expect(text).not.toContain('CANARIO');
    expect(canary.seen).toEqual([]);
  });

  it.each([
    ['en el documento', '<script>document.body.append("SE EJECUTÓ")</script>'],
    ['en un onerror', `<img src="data:," onerror="document.body.append('SE EJECUTÓ')">`],
    ['en un onload de SVG', `<svg onload="document.body.append('SE EJECUTÓ')"></svg>`],
    ['en un srcdoc', `<iframe srcdoc="<script>document.write('SE EJECUTÓ')</script>"></iframe>`],
    ['en un iframe data:', `<iframe src="data:text/html,<script>document.write('SE EJECUTÓ')</script>"></iframe>`],
  ])('un script %s no se ejecuta', async (_, hostile) => {
    const text = await printText(`<!doctype html><body>${hostile}<p>Contenido del CV</p>`);

    expect(text).toBe('Contenido del CV');
  });

  it.each<[string, (file: string) => string]>([
    ['un iframe', (file) => `<iframe src="${file}"></iframe>`],
    ['un object', (file) => `<object data="${file}"></object>`],
    ['un meta refresh', (file) => `<meta http-equiv="refresh" content="0;url=${file}">`],
  ])('%s a file:// no lee archivos del contenedor', async (_, hostile) => {
    const text = await printText(`<!doctype html>${hostile(pathToFileURL(secretFile).href)}<p>Contenido del CV</p>`);

    expect(text).toBe('Contenido del CV');
  });

  it.each(['data:text/html,OTRO', 'about:blank', 'about:srcdoc', ''])(
    'un meta refresh a «%s» no reemplaza el documento',
    async (target) => {
      const text = await printText(
        `<!doctype html><meta http-equiv="refresh" content="0;url=${target}"><p>Contenido del CV</p>`,
      );

      expect(text).toBe('Contenido del CV');
    },
  );

  it('las imágenes embebidas como data: sí se cargan', async () => {
    const image = `data:image/svg+xml,${encodeURIComponent(svg('<text y="15">EMBEBIDA</text>'))}`;

    expect(await printText(`<!doctype html><img src="${image}">`)).toContain('EMBEBIDA');
  });
});
