// node render.mjs <pdfjs|pdfium-wasm> <archivo> <lado largo en px>  →  la primera página como imagen: tiempo, peso y tokens.
import { createCanvas, ImageData } from '@napi-rs/canvas';
import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';

const [library, file, longEdge = '1568'] = process.argv.slice(2);
const data = await readFile(file);
const started = performance.now();
let canvas;
if (library === 'pdfjs') {
  const { openPdf } = await import('./read_pdf.mjs');
  const page = await (await openPdf(data)).getPage(1);
  const size = page.getViewport({ scale: 1 });
  // Se fija el lado de la imagen y no los DPI: el tamaño de la página lo elige quien armó el archivo.
  const viewport = page.getViewport({ scale: Number(longEdge) / Math.max(size.width, size.height) });
  canvas = createCanvas(Math.round(viewport.width), Math.round(viewport.height));
  await page.render({ canvas, canvasContext: canvas.getContext('2d'), viewport }).promise;
} else {
  const { PDFiumLibrary } = await import('@hyzyla/pdfium');
  const page = (await (await PDFiumLibrary.init()).loadDocument(data)).getPage(0);
  const { originalWidth, originalHeight } = page.getOriginalSize();
  const { width, height, data: pixels } = await page.render({
    scale: Number(longEdge) / Math.max(originalWidth, originalHeight),
    render: 'bitmap',
  });
  for (let i = 0; i < pixels.length; i += 4) [pixels[i], pixels[i + 2]] = [pixels[i + 2], pixels[i]];
  canvas = createCanvas(width, height);
  canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(pixels), width, height), 0, 0);
}
const drawn = performance.now();
const png = await canvas.encode('png');
const jpeg = await canvas.encode('jpeg', 80);
const tokens = Math.ceil(canvas.width / 28) * Math.ceil(canvas.height / 28);
console.log([basename(file), library, `${canvas.width}x${canvas.height}`, `${Math.round(drawn - started)} ms`,
  `png ${Math.round(png.length / 1024)} KB`, `jpeg ${Math.round(jpeg.length / 1024)} KB`, `${tokens} tokens`,
  `${Math.round(process.resourceUsage().maxRSS / 1024)} MB`].join(' | '));
if (process.env.SAVE) await (await import('node:fs/promises')).writeFile(process.env.SAVE, png);
process.exit(0);
