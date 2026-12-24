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
}

/** La posición donde empieza cada página, desde la segunda. */
export function pageStarts(blocks: Block[], pageHeight: number): number[] {
  const starts: number[] = [];
  let start = blocks[0]?.top ?? 0;

  for (let index = 0; index < blocks.length; index++) {
    const block = blocks[index]!;
    if (block.bottom - start <= pageHeight) continue;

    let first = index;
    while (first > 0 && blocks[first - 1]!.keepWithNext) first--;
    const canMove = blocks[first]!.top > start;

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

/** El primer renglón que pasa a la página siguiente, si el bloque se puede partir ahí. */
function splitAt({ lines, orphans, widows }: Block, limit: number, canMove: boolean): number | undefined {
  const fit = Math.min(lines.filter(({ bottom }) => bottom <= limit).length, lines.length - widows);
  if (fit < (canMove ? orphans : 1)) return undefined;
  return lines[fit]?.top;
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
    const whole = style.breakInside.startsWith('avoid') && rect.height <= pageHeight;

    if (children.length > 0 && !whole) {
      children.forEach(visit);
    } else if (rect.height > 0) {
      blocks.push({
        top: rect.top - origin,
        bottom: rect.bottom - origin,
        lines: whole ? [] : readLines(element, origin),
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

function readLines(element: Element, origin: number): Line[] {
  const range = element.ownerDocument.createRange();
  range.selectNodeContents(element);
  const lines: Line[] = [];
  for (const { top, bottom, height } of range.getClientRects()) {
    if (height === 0) continue;
    const last = lines.at(-1);
    if (last && Math.abs(last.top - (top - origin)) <= 2) last.bottom = Math.max(last.bottom, bottom - origin);
    else lines.push({ top: top - origin, bottom: bottom - origin });
  }
  return lines;
}
