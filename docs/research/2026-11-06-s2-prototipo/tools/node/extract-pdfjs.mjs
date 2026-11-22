// Extrae el texto de cada PDF con pdf.js (el extractor de Firefox y de muchas herramientas web).
// node extract-pdfjs.mjs <pdf>...  → escribe <pdf>.pdfjs.txt, páginas separadas por \f
import { readFileSync, writeFileSync } from "node:fs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

for (const file of process.argv.slice(2)) {
  const doc = await getDocument({ data: new Uint8Array(readFileSync(file)), useSystemFonts: false, isEvalSupported: false }).promise;
  const pages = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    let text = "";
    for (const item of content.items) {
      if (!("str" in item)) continue;
      text += item.str + (item.hasEOL ? "\n" : "");
    }
    pages.push(text);
  }
  writeFileSync(`${file}.pdfjs.txt`, pages.join("\f"));
  await doc.cleanup?.();
}
