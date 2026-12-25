// node signals.mjs <pdf…>  →  lo que mira la regla de «sin capa de texto», página por página y por archivo.
import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { openPdf, pageSignals, rawText } from './read_pdf.mjs';
import { classify, readability } from './text_layer.mjs';

for (const file of process.argv.slice(2)) {
  const pdf = await openPdf(await readFile(file));
  const pages = [];
  for (let number = 1; number <= pdf.numPages; number++) {
    const page = await pdf.getPage(number);
    pages.push({ text: await rawText(page), ...(await pageSignals(page)) });
  }
  const whole = readability(pages.map(({ text }) => text).join('\n'));
  const cells = pages.map(({ text, image, paths }) => `${readability(text).chars}c/${Math.round(image * 100)}%img/${paths}p`);
  const percent = (value) => `${Math.round(value * 100)}%`;
  console.log(
    [basename(file, '.pdf'), cells.join(' ; '), percent(whole.broken), percent(whole.wordlike),
      whole.words, percent(whole.common), JSON.stringify(classify(pages))].join(' | '),
  );
}
process.exit(0);
