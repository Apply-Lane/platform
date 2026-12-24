import { describe, expect, it } from 'vitest';
import { destination } from './use-drag';

/** Tres elementos de 100, 400 y 40 de alto, separados por 20. */
const boxes = [
  { top: 0, bottom: 100 },
  { top: 120, bottom: 520 },
  { top: 540, bottom: 580 },
];

describe('A dónde va lo que se arrastra', () => {
  it.each([
    ['apenas movido queda donde estaba', 0, 60, 0],
    ['toma el lugar de uno alto sin tener que cruzarlo por la mitad', 0, 70, 1],
    ['llega al final', 0, 480, 2],
    ['un elemento alto toma el lugar de uno chico al cubrir su mitad', 1, 41, 2],
    ['sube', 2, -70, 1],
    ['sube hasta el principio', 2, -540, 0],
  ])('%s', (_, from, offset, to) => {
    expect(destination(boxes, from, offset)).toBe(to);
  });
});
