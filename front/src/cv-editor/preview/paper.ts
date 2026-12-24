import { pageStarts, readBlocks } from './page-breaks';

export interface PaperSize {
  width: number;
  height: number;
  /** Dónde empieza cada página desde la segunda, desde el borde de arriba del papel. */
  pageStarts: number[];
}

/** Reemplaza el cuerpo del papel e informa su tamaño. Lo que devuelve corta los avisos que falten. */
export function showPaper(paper: Document, html: string, onSize: (size: PaperSize | undefined) => void): () => void {
  let current = true;
  const update = () => {
    // Si el iframe se está volviendo a cargar, este documento ya no se ve y no tiene medidas: sigue el nuevo.
    if (current && paper.defaultView) onSize(measure(paper));
  };
  paper.body.innerHTML = html;
  // El iframe redondea el tamaño del papel: por menos de un píxel saldrían barras adentro de la hoja.
  paper.documentElement.style.overflow = 'hidden';
  // Un link seguido con el teclado abriría el sitio adentro del papel. En el PDF se quedan.
  paper.querySelectorAll('a').forEach((link) => link.removeAttribute('href'));
  update();
  // La primera vez, la tipografía termina de cargar después del texto y cambia los renglones.
  void paper.fonts?.ready?.then(update);
  return () => {
    current = false;
  };
}

/** El tamaño del papel y la altura útil los publica el template: acá no se escribe ninguno (ADR-0007, decisión 4). */
function measure(paper: Document): PaperSize | undefined {
  const page = paper.querySelector<HTMLElement>('main');
  if (!page) return undefined;
  const { width, height } = page.getBoundingClientRect();
  const pageHeight = Number.parseFloat(
    paper.defaultView!.getComputedStyle(page).getPropertyValue('--page-content-height'),
  );
  return { width, height, pageStarts: pageHeight > 0 ? pageStarts(readBlocks(page, pageHeight), pageHeight) : [] };
}
