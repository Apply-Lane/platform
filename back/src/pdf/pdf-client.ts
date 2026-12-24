/** También es el token de Nest. */
export abstract class PdfClient {
  /**
   * Imprime un HTML completo, con sus estilos, fuentes e imágenes adentro: el servicio no carga nada de afuera.
   * Si no puede, tira `ProblemException` con `pdf_unavailable`, `pdf_busy`, `pdf_timeout` o `pdf_too_large`.
   */
  abstract print(html: string): Promise<Uint8Array<ArrayBuffer>>;
}
