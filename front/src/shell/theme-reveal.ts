import { flushSync } from 'react-dom';

export interface RevealOrigin {
  x: number;
  y: number;
}

interface Viewport extends RevealOrigin {
  width: number;
  height: number;
}

const STEPS = 60;
const POINTS = 120;
const LOBES = 9;
/** Alto máximo de la onda, en px. */
const MAX_WAVE = 56;

/** Entra suave desde el botón y acelera: así la onda se ve mientras el círculo todavía es chico. */
const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/**
 * Cuadros de `clip-path` para revelar el modo nuevo: un círculo que nace en el
 * botón y crece hasta tapar la esquina más lejana. El borde ondula (dos ondas
 * que giran en sentidos opuestos) y la onda se apaga al final, así el último
 * cuadro cubre la pantalla entera. Todos los cuadros tienen los mismos puntos,
 * para que el navegador los interpole.
 */
export function waveRevealFrames({ x, y, width, height }: Viewport): string[] {
  const farthest = Math.max(
    Math.hypot(x, y),
    Math.hypot(width - x, y),
    Math.hypot(x, height - y),
    Math.hypot(width - x, height - y),
  );
  const finalRadius = farthest + 2;

  return Array.from({ length: STEPS + 1 }, (_, step) => {
    const t = step / STEPS;
    const radius = easeInOut(t) * finalRadius;
    // La onda crece con el círculo y se apaga recién al final.
    const wave = Math.min(radius * 0.2, MAX_WAVE) * (1 - t ** 3);
    const phase = t * Math.PI * 3;

    const points = Array.from({ length: POINTS }, (_, i) => {
      const angle = (i / POINTS) * Math.PI * 2;
      const r =
        radius +
        wave * (0.7 * Math.sin(LOBES * angle + phase) + 0.3 * Math.sin((LOBES + 4) * angle - phase * 1.4));
      return `${(x + r * Math.cos(angle)).toFixed(1)}px ${(y + r * Math.sin(angle)).toFixed(1)}px`;
    });
    return `polygon(${points.join(', ')})`;
  });
}

const DURATION = 1100;

/**
 * Aplica el cambio de modo con la onda que sale de `origin`. Sin View
 * Transitions, sin `origin` o con movimiento reducido, el cambio es inmediato.
 */
export function revealTheme(apply: () => void, origin?: RevealOrigin) {
  const reduceMotion =
    typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!origin || reduceMotion || typeof document.startViewTransition !== 'function') {
    apply();
    return;
  }

  const root = document.documentElement;
  // Sin transiciones de color durante la captura: el modo nuevo entra ya pintado.
  root.dataset.themeSwitching = '';
  const transition = document.startViewTransition(() => flushSync(apply));
  transition.ready
    .then(() => {
      root.animate(
        { clipPath: waveRevealFrames({ ...origin, width: window.innerWidth, height: window.innerHeight }) },
        { duration: DURATION, easing: 'linear', pseudoElement: '::view-transition-new(root)' },
      );
    })
    .catch(() => {});
  transition.finished.finally(() => delete root.dataset.themeSwitching);
}
