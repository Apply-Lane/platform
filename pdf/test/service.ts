import type { AddressInfo } from 'node:net';
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { ChromePrinter } from '../src/chrome-printer.ts';
import { createPdfServer, LIMITS, type Limits, type Printer } from '../src/server.ts';

export type Service = Awaited<ReturnType<typeof startService>>;

export async function startService(limits: Partial<Limits> = {}, printer: Printer = new ChromePrinter()) {
  const server = createPdfServer(printer, { ...LIMITS, ...limits });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    url,
    print: (html: string, signal?: AbortSignal) =>
      fetch(`${url}/pdf`, { method: 'POST', headers: { 'content-type': 'text/html' }, body: html, signal }),
    waiting: async () => ((await (await fetch(`${url}/health`)).json()) as { waiting: number }).waiting,
    stop: async () => {
      server.closeAllConnections();
      server.close();
      await printer.close();
    },
  };
}

export async function readPdf(response: Response) {
  const document = await getDocument({ data: new Uint8Array(await response.arrayBuffer()), fontExtraProperties: true })
    .promise;
  const pages = await Promise.all(
    Array.from({ length: document.numPages }, async (_, index) => {
      const page = await document.getPage(index + 1);
      const { items } = await page.getTextContent();
      const [, , width = 0, height = 0] = page.view;
      return {
        text: items
          .map((item) => ('str' in item ? item.str + (item.hasEOL ? ' ' : '') : ''))
          .join('')
          .replace(/\s+/g, ' ')
          .trim(),
        width: Math.round(width),
        height: Math.round(height),
      };
    }),
  );
  const links: string[] = [];
  const fonts = new Set<string>();
  for (let number = 1; number <= document.numPages; number++) {
    const page = await document.getPage(number);
    for (const { url } of (await page.getAnnotations()) as { url?: string }[]) if (url) links.push(url);
    const { fnArray, argsArray } = await page.getOperatorList();
    fnArray.forEach((operation, index) => {
      if (operation === OPS.setFont) fonts.add((page.commonObjs.get(argsArray[index][0]) as { name: string }).name);
    });
  }
  const { info } = await document.getMetadata();
  const outline = (await document.getOutline()) ?? [];
  const markInfo = (await document.getMarkInfo()) as unknown as Map<string, boolean> | null;
  return {
    pages,
    links,
    fonts: [...fonts],
    language: (info as { Language?: string }).Language,
    tagged: markInfo?.get('Marked') === true,
    outline: outline.map((entry: { title: string }) => entry.title),
  };
}
