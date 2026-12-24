import { describe, expect, it } from 'vitest';
import { countLines, pageStarts, type Block } from './page-breaks';

const PAGE = 100;

/** Bloques de 10 por renglón, uno abajo del otro. */
function stack(...blocks: { lines: number; splits?: boolean; keepWithNext?: boolean }[]): Block[] {
  let top = 0;
  return blocks.map(({ lines, splits = false, keepWithNext = false }) => {
    const block = {
      top,
      bottom: top + lines * 10,
      lines: splits ? Array.from({ length: lines }, (_, i) => ({ top: top + i * 10, bottom: top + i * 10 + 10 })) : [],
      orphans: 2,
      widows: 2,
      keepWithNext,
    };
    top += lines * 10;
    return block;
  });
}

describe('Renglones de un bloque', () => {
  it.each([
    ['sin texto', [], 0],
    ['con letras de distinta altura en el mismo', [10, 11.5, 10], 1],
    ['con un `span` que ocupa dos, que los trae repetidos', [10, 30, 10, 30], 2],
    ['con texto antes y después de ese `span`', [10, 10, 30, 10, 30, 30, 50], 3],
  ])('%s', (_case, tops, count) => {
    expect(countLines(tops)).toBe(count);
  });
});

describe('Saltos de página', () => {
  it('lo que entra justo en una página no se corta', () => {
    expect(pageStarts(stack({ lines: 6 }, { lines: 4 }), PAGE)).toEqual([]);
  });

  it('un bloque que no se parte pasa entero a la página siguiente', () => {
    expect(pageStarts(stack({ lines: 8 }, { lines: 4 }, { lines: 4 }), PAGE)).toEqual([80]);
  });

  it('un título no queda solo al pie: baja con lo que sigue', () => {
    expect(pageStarts(stack({ lines: 8 }, { lines: 1, keepWithNext: true }, { lines: 4 }), PAGE)).toEqual([80]);
  });

  it('un párrafo se parte entre renglones', () => {
    expect(pageStarts(stack({ lines: 7 }, { lines: 8, splits: true }), PAGE)).toEqual([100]);
  });

  it('un párrafo no deja un renglón suelto en ninguna de las dos páginas', () => {
    expect(pageStarts(stack({ lines: 9 }, { lines: 5, splits: true }), PAGE)).toEqual([90]);
    expect(pageStarts(stack({ lines: 6 }, { lines: 5, splits: true }), PAGE)).toEqual([90]);
  });

  it('en un párrafo de tres renglones quedan dos al pie, como corta Chrome, o pasa entero', () => {
    expect(pageStarts(stack({ lines: 8 }, { lines: 3, splits: true }), PAGE)).toEqual([100]);
    expect(pageStarts(stack({ lines: 9 }, { lines: 3, splits: true }), PAGE)).toEqual([90]);
  });

  it('un párrafo más largo que una página se corta las veces que haga falta', () => {
    expect(pageStarts(stack({ lines: 25, splits: true }), PAGE)).toEqual([100, 200]);
  });

  it('un bloque indivisible más alto que la página no cuelga el cálculo', () => {
    expect(pageStarts(stack({ lines: 1, keepWithNext: true }, { lines: 15 }, { lines: 2 }), PAGE)).toEqual([160]);
  });

  it('un puesto más alto que una página empieza en una nueva con su título, como en Chrome, y ahí se parte', () => {
    const blocks = stack({ lines: 3 }, { lines: 1, keepWithNext: true }, { lines: 1 }, ...Array(12).fill({ lines: 1 }));
    blocks[2]!.wholeUntil = blocks.at(-1)!.bottom;

    expect(pageStarts(blocks, PAGE)).toEqual([30, 130]);
    expect(pageStarts(blocks.slice(2), PAGE)).toEqual([140]);
  });
});
