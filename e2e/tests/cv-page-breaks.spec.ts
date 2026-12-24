import type { Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { isDeepStrictEqual } from 'node:util';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { expect, test } from '../fixtures';
import { generateCvs } from '../generated-cvs';

const SEED = 20261223;
const CVS = 150;

/** La primera palabra de cada página desde la segunda, según las marcas de la vista previa. */
function firstWordsInPreview(page: Page) {
  return page.getByRole('group', { name: 'Papel del CV' }).evaluate((group) => {
    const frame = group.querySelector('iframe')!;
    const paper = frame.contentDocument!;
    const scale = frame.getBoundingClientRect().width / frame.offsetWidth;
    const top = paper.querySelector('main')!.getBoundingClientRect().top;
    const starts = [...group.querySelectorAll<HTMLElement>('[aria-hidden="true"]')].map(
      (mark) => Number.parseFloat(mark.style.top) / scale + top,
    );
    const texts = paper.createTreeWalker(paper.body, NodeFilter.SHOW_TEXT);
    const words: { word: string; middle: number }[] = [];
    while (texts.nextNode()) {
      const text = texts.currentNode as Text;
      for (const match of text.data.matchAll(/[^\s·|,:]+/g)) {
        const range = paper.createRange();
        range.setStart(text, match.index);
        range.setEnd(text, match.index + match[0].length);
        const rect = range.getBoundingClientRect();
        words.push({ word: match[0], middle: (rect.top + rect.bottom) / 2 });
      }
    }
    return starts.map((start) => words.find(({ middle }) => middle > start)?.word.toUpperCase());
  });
}

/** Desde el contenedor `backend`, porque `pdf` no publica puertos. */
const PRINT = `
  const print = async (body) => {
    const headers = { 'content-type': 'text/html; charset=utf-8' };
    const response = await fetch(process.env.PDF_URL + '/pdf', { method: 'POST', headers, body });
    if (!response.ok) throw new Error('pdf respondió ' + response.status);
    return Buffer.from(await response.arrayBuffer()).toString('base64');
  };
  (async () => {
    const printed = [];
    for (const html of JSON.parse(require('node:fs').readFileSync(0))) printed.push(await print(html));
    process.stdout.write(JSON.stringify(printed));
  })();
`;

function printAll(documents: string[]): string[] {
  const printed = execFileSync('docker', ['compose', 'exec', '-T', 'backend', 'node', '-e', PRINT], {
    cwd: new URL('../..', import.meta.url),
    input: JSON.stringify(documents),
    maxBuffer: 256 * 1024 * 1024,
  });
  return JSON.parse(printed.toString());
}

async function firstWordsInPdf(pdf: string) {
  const document = await getDocument({ data: new Uint8Array(Buffer.from(pdf, 'base64')), verbosity: 0 }).promise;
  const words: (string | undefined)[] = [];
  for (let number = 2; number <= document.numPages; number++) {
    const { items } = await (await document.getPage(number)).getTextContent();
    const text = items.map((item) => ('str' in item ? item.str + (item.hasEOL ? ' ' : '') : '')).join('');
    // El PDF trae la viñeta como texto, y el papel no.
    words.push(/[^\s·|•,:]+/.exec(text)?.[0].toUpperCase());
  }
  return words;
}

// ADR-0007, decisión 8.
test('la vista previa corta las páginas donde las corta el PDF', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'notebook-dark', 'El papel es igual en todos los tamaños y modos.');
  test.setTimeout(240_000);
  await page.goto('/base-cvs/new');
  await page.getByLabel('Nombre').fill('Saltos de página');
  await page.getByRole('button', { name: 'Crear CV base' }).click();
  await expect(page.getByLabel('Nombre completo')).toBeEditable();

  const shell = await (await page.request.get('/cv-preview')).text();
  let generated: ReturnType<typeof generateCvs>[number];
  await page.route('/cv-preview', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    const { language, content } = route.request().postDataJSON();
    await route.continue({ postData: JSON.stringify({ language, content: { ...content, ...generated } }) });
  });

  const previews: (string | undefined)[][] = [];
  const documents: string[] = [];
  for (const [index, cv] of generateCvs(CVS, SEED).entries()) {
    generated = cv;
    const answer = page.waitForResponse(
      (response) => response.request().method() === 'POST' && response.url().endsWith('/cv-preview'),
    );
    await page.getByLabel('Título').fill(`CV ${index}`);
    const { html } = await (await answer).json();
    await expect(page.frameLocator('iframe').locator('main')).toContainText(cv.contact.headline);
    previews.push(await firstWordsInPreview(page));
    documents.push(shell.replace('<body></body>', `<body>${html}</body>`));
  }

  const pdfs = await Promise.all(printAll(documents).map(firstWordsInPdf));
  const wrong = pdfs.flatMap((pdf, index) =>
    isDeepStrictEqual(pdf, previews[index]) ? [] : [{ index, pdf, preview: previews[index] }],
  );
  expect(wrong).toEqual([]);
  expect(pdfs.flat().length, 'los CVs generados tienen que ocupar varias páginas').toBeGreaterThan(CVS);
});
