import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

/** Un PDF según pdf.js, el extractor de Firefox. */
export async function readPdf(bytes: Uint8Array) {
  const document = await getDocument({ data: new Uint8Array(bytes), verbosity: 0 }).promise;
  const pages: string[] = [];
  const fontSizes = new Set<number>();
  const sizes = new Set<string>();
  for (let number = 1; number <= document.numPages; number++) {
    const page = await document.getPage(number);
    sizes.add(page.view.map(Math.round).join(' '));
    let text = '';
    for (const item of (await page.getTextContent()).items) {
      if (!('str' in item)) continue;
      text += item.str + (item.hasEOL ? '\n' : '');
      if (item.str.trim()) fontSizes.add(Math.round(item.height * 10) / 10);
    }
    pages.push(text);
  }
  // Los tipos de pdf.js dicen que es un objeto, y es un `Map`.
  const markInfo = (await document.getMarkInfo()) as unknown as Map<string, boolean> | null;
  const { info } = await document.getMetadata();
  return {
    pages,
    /** Ancho y alto en puntos, uno por tamaño distinto. */
    pageSizes: [...sizes],
    fontSizes: [...fontSizes].sort((a, b) => a - b),
    language: (info as { Language?: string }).Language,
    title: (info as { Title?: string }).Title,
    tagged: markInfo?.get('Marked') === true,
  };
}
