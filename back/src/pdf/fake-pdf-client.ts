import { PdfClient } from './pdf-client.js';

/** Para los tests: no es un PDF que se pueda abrir, pero lleva adentro el HTML que se mandó a imprimir. */
export class FakePdfClient extends PdfClient {
  override async print(html: string): Promise<Uint8Array<ArrayBuffer>> {
    return new TextEncoder().encode(`%PDF-1.4\n${html}\n%%EOF\n`);
  }
}
