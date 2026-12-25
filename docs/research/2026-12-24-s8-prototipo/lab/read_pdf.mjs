// Texto de un PDF con pdf.js, en el orden del archivo o separando columnas por posición.
import { getDocument, OPS, VerbosityLevel } from 'pdfjs-dist/legacy/build/pdf.mjs';

const ROOT = new URL('./node_modules/pdfjs-dist/', import.meta.resolve('pdfjs-dist/package.json').replace(/node_modules.*/, ''));

export async function openPdf(data, password) {
  return getDocument({
    data: new Uint8Array(data),
    password,
    verbosity: VerbosityLevel.ERRORS,
    cMapUrl: new URL('cmaps/', ROOT).pathname,
    standardFontDataUrl: new URL('standard_fonts/', ROOT).pathname,
    useSystemFonts: false,
    disableFontFace: true,
  }).promise;
}

export async function rawText(page) {
  const { items } = await page.getTextContent();
  return items.map(({ str, hasEOL }) => str + (hasEOL ? '\n' : '')).join('');
}

/** Los links de la página: casi siempre la URL está solo en el destino. */
export async function linksOf(page) {
  const urls = (await page.getAnnotations()).map(({ url }) => url).filter(Boolean);
  return [...new Set(urls)].map((url) => `\n[link] ${url}`).join('');
}

/** El texto separado en columnas por posición, y al final los links. */
export async function columnText(page) {
  const { items } = await page.getTextContent();
  const boxes = items
    .filter(({ str }) => str.trim())
    .map(({ str, transform, width }) => ({
      str,
      x: transform[4],
      y: -transform[5],
      right: transform[4] + width,
      size: Math.hypot(transform[2], transform[3]) || 1,
    }));
  return columns(boxes).map(linesOf).join('\n\n') + (await linksOf(page));
}

/** Corta en dos columnas cuando hay una franja vertical vacía con bastante texto a cada lado; si no, busca un corte horizontal que la deje a la vista. */
function columns(boxes) {
  const cut = verticalCut(boxes);
  if (cut !== null) return [boxes.filter((b) => b.x < cut), boxes.filter((b) => b.x >= cut)].flatMap(columns);
  const rows = [...new Set(boxes.map(({ y }) => Math.round(y)))].sort((a, b) => a - b);
  for (const row of rows.slice(1, Math.ceil(rows.length / 2))) {
    const below = boxes.filter(({ y }) => Math.round(y) >= row);
    if (verticalCut(below) !== null) return [boxes.filter(({ y }) => Math.round(y) < row), ...columns(below)];
  }
  return [boxes];
}

const MIN_SHARE = 0.15;
const MIN_ROWS = 4;

function verticalCut(boxes) {
  if (boxes.length < 2 * MIN_ROWS) return null;
  const total = boxes.reduce((sum, { str }) => sum + str.length, 0);
  const sorted = [...boxes].sort((a, b) => a.x - b.x);
  const size = sorted.map((b) => b.size).sort((a, b) => a - b)[sorted.length >> 1];
  let right = sorted[0].right;
  let chars = 0;
  let best = null;
  for (const [index, box] of sorted.entries()) {
    const gap = box.x - right;
    const share = chars / total;
    if (gap >= size * 0.9 && share >= MIN_SHARE && share <= 1 - MIN_SHARE && (!best || gap > best.gap)) {
      const rows = (side) => new Set(side.map(({ y }) => Math.round(y))).size;
      if (rows(sorted.slice(0, index)) >= MIN_ROWS && rows(sorted.slice(index)) >= MIN_ROWS)
        best = { gap, x: (box.x + right) / 2 };
    }
    right = Math.max(right, box.right);
    chars += box.str.length;
  }
  return best && best.x;
}

function linesOf(boxes) {
  const lines = [];
  for (const box of [...boxes].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const line = lines.at(-1);
    if (line && Math.abs(line.y - box.y) < Math.max(line.size, box.size) * 0.4) line.boxes.push(box);
    else lines.push({ y: box.y, size: box.size, boxes: [box] });
  }
  return lines
    .map(({ boxes: row }) => {
      row.sort((a, b) => a.x - b.x);
      return row.reduce((text, box, i) => {
        const gap = i ? box.x - row[i - 1].right : 0;
        return text + (gap > box.size * 1.5 ? '\t' : gap > box.size * 0.15 ? ' ' : '') + box.str;
      }, '');
    })
    .join('\n');
}

/** Lo que mira la regla de «sin capa de texto». */
export async function pageSignals(page) {
  const { fnArray, argsArray } = await page.getOperatorList();
  const [x0, y0, x1, y1] = page.view;
  let ctm = [1, 0, 0, 1, 0, 0];
  const stack = [];
  let covered = 0;
  let paths = 0;
  fnArray.forEach((fn, i) => {
    if (fn === OPS.save) stack.push(ctm);
    else if (fn === OPS.restore) ctm = stack.pop() ?? ctm;
    else if (fn === OPS.transform) ctm = multiply(ctm, argsArray[i]);
    else if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject)
      covered = Math.max(covered, Math.abs(ctm[0] * ctm[3] - ctm[1] * ctm[2]));
    else if (fn === OPS.constructPath) paths++;
  });
  return { image: Math.min(1, covered / ((x1 - x0) * (y1 - y0))), paths };
}

function multiply(m, n) {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}
