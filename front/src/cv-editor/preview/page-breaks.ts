/** Dónde corta las páginas el PDF, calculado sobre la vista previa (ADR-0007, decisión 8). */

interface Line {
  top: number;
  bottom: number;
}

export interface Block extends Line {
  /** Los renglones por los que se puede partir. Vacío si no se parte. */
  lines: Line[];
  orphans: number;
  widows: number;
  keepWithNext: boolean;
  /** Dónde termina el elemento que empieza acá, si pide no partirse y es más alto que una página. */
  wholeUntil?: number;
}

/** La posición donde empieza cada página, desde la segunda. */
export function pageStarts(blocks: Block[], pageHeight: number): number[] {
  const starts: number[] = [];
  let start = blocks[0]?.top ?? 0;

  for (let index = 0; index < blocks.length; index++) {
    const block = blocks[index]!;
    let first = index;
    while (first > 0 && blocks[first - 1]!.keepWithNext) first--;
    const canMove = blocks[first]!.top > start;

    // Como Chrome: aunque igual se vaya a partir, primero lo pasa a una página nueva.
    if (canMove && block.wholeUntil !== undefined && block.wholeUntil - start > pageHeight) {
      starts.push((start = blocks[first]!.top));
      index = first - 1;
      continue;
    }
    if (block.bottom - start <= pageHeight) continue;

    const next = splitAt(block, start + pageHeight, canMove) ?? (canMove ? blocks[first]!.top : undefined);
    if (next === undefined) {
      // Más alto que una página y sin dónde partirlo: sigue después de él.
      const following = blocks[index + 1];
      if (following) starts.push((start = following.top));
      continue;
    }
    starts.push((start = next));
    // Lo que pasó a la página nueva puede necesitar otro corte.
    index = (next === blocks[first]!.top ? first : index) - 1;
  }
  return starts;
}

/**
 * El primer renglón que pasa a la página siguiente, si el bloque se puede partir ahí. Como Chrome: si no se pueden
 * cumplir los dos, vale `orphans` y no `widows`.
 */
function splitAt({ lines, orphans, widows }: Block, limit: number, canMove: boolean): number | undefined {
  const fit = lines.filter(({ bottom }) => bottom <= limit).length;
  const least = canMove ? orphans : 1;
  if (fit < least) return undefined;
  return lines[Math.max(least, Math.min(fit, lines.length - widows))]?.top;
}

/** Lee los bloques por los valores computados del CSS, sin conocer las clases del template. */
export function readBlocks(root: HTMLElement, pageHeight: number): Block[] {
  const view = root.ownerDocument.defaultView!;
  const origin = root.getBoundingClientRect().top;
  const blocks: Block[] = [];

  function visit(element: Element) {
    const style = view.getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    const children = [...element.children].filter((child) => isBlock(view.getComputedStyle(child)));
    const avoidsBreak = style.breakInside.startsWith('avoid');
    const whole = avoidsBreak && rect.height <= pageHeight;

    if (children.length > 0 && !whole) {
      const first = blocks.length;
      children.forEach(visit);
      if (avoidsBreak && blocks[first]) blocks[first].wholeUntil = rect.bottom - origin;
    } else if (rect.height > 0) {
      const box = { top: rect.top - origin, bottom: rect.bottom - origin };
      blocks.push({
        ...box,
        lines: whole ? [] : readLines(element, box, style),
        orphans: lineCount(style.orphans),
        widows: lineCount(style.widows),
        keepWithNext: false,
      });
    }
    const last = blocks.at(-1);
    if (last && style.breakAfter.startsWith('avoid')) last.keepWithNext = true;
  }

  [...root.children].forEach(visit);
  return blocks;
}

const isBlock = ({ display }: CSSStyleDeclaration) => display !== 'none' && !display.startsWith('inline');

/** Firefox no informa `orphans` ni `widows`: vale el valor inicial de CSS. */
const lineCount = (value: string | undefined) => Number.parseInt(value ?? '', 10) || 2;

const pixels = (value: string) => Number.parseFloat(value) || 0;

/** Un `span` de varios renglones los repite: vienen los suyos y después los de su texto. */
export function countLines(tops: number[]): number {
  let count = 0;
  let last = -Infinity;
  for (const top of tops) {
    if (top - last <= 2) continue;
    last = top;
    count++;
  }
  return count;
}

/** Chrome corta por la caja del renglón, que es más alta que la del texto: se reparte el alto del bloque. */
function readLines(element: Element, box: Line, style: CSSStyleDeclaration): Line[] {
  const range = element.ownerDocument.createRange();
  range.selectNodeContents(element);
  const count = countLines([...range.getClientRects()].filter(({ height }) => height > 0).map(({ top }) => top));
  const top = box.top + pixels(style.borderTopWidth) + pixels(style.paddingTop);
  const bottom = box.bottom - pixels(style.borderBottomWidth) - pixels(style.paddingBottom);
  const height = (bottom - top) / count;
  return Array.from({ length: count }, (_, index) => ({
    top: top + index * height,
    bottom: top + (index + 1) * height,
  }));
}
