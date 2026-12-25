// Un lector por librería: recibe los bytes y devuelve el texto de cada página.
async function pagesOf(pdf, textOf) {
  const pages = [];
  for (let number = 1; number <= pdf.numPages; number++) {
    const page = await pdf.getPage(number);
    pages.push(await textOf(page));
    page.cleanup();
  }
  return pages;
}

export const readers = {
  async pdfjs(data) {
    const { openPdf, rawText, linksOf } = await import('./read_pdf.mjs');
    return pagesOf(await openPdf(data), async (page) => (await rawText(page)) + (await linksOf(page)));
  },
  async 'pdfjs-columns'(data) {
    const { openPdf, columnText } = await import('./read_pdf.mjs');
    return pagesOf(await openPdf(data), columnText);
  },
  async 'pdfium-wasm'(data) {
    const { PDFiumLibrary } = await import('@hyzyla/pdfium');
    const document = await (await PDFiumLibrary.init()).loadDocument(data);
    const pages = [];
    for (const page of document.pages()) {
      pages.push(page.getText());
      page.close();
    }
    return pages;
  },
  async mammoth(data) {
    const { default: mammoth } = await import('mammoth');
    return [(await mammoth.extractRawText({ buffer: data })).value];
  },
  async officeparser(data) {
    const { parseOffice } = await import('officeparser');
    const document = await parseOffice(data, { allowRemoteAssets: false, ocr: false });
    return [(await document.to('text')).value];
  },
  async 'own-docx'(data) {
    const { readDocx } = await import('./read_docx.mjs');
    return [(await readDocx(data)).text];
  },
};
