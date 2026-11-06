import { describe, expect, it } from 'vitest';
import { waveRevealFrames } from './theme-reveal';

function points(frame: string) {
  return [...frame.matchAll(/(-?[\d.]+)px (-?[\d.]+)px/g)].map((m) => [Number(m[1]), Number(m[2])] as const);
}

const viewport = { x: 1200, y: 40, width: 1440, height: 900 };
const distances = (frame: string) => points(frame).map(([px, py]) => Math.hypot(px - viewport.x, py - viewport.y));

describe('waveRevealFrames', () => {
  const frames = waveRevealFrames(viewport);

  it('nace en el botón como un punto', () => {
    expect(Math.max(...distances(frames[0]!))).toBeLessThan(1);
  });

  it('termina cubriendo toda la pantalla, también la esquina más lejana', () => {
    const farthestCorner = Math.hypot(viewport.x - 0, viewport.y - viewport.height);
    expect(Math.min(...distances(frames.at(-1)!))).toBeGreaterThan(farthestCorner);
  });

  it('en el medio el borde ondula: no es un círculo', () => {
    const middle = distances(frames[Math.floor(frames.length / 2)]!);
    expect(Math.max(...middle) - Math.min(...middle)).toBeGreaterThan(8);
  });

  it('todos los cuadros tienen la misma cantidad de puntos, para poder interpolarlos', () => {
    const counts = new Set(frames.map((f) => points(f).length));
    expect(counts.size).toBe(1);
  });
});
