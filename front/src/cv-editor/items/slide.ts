export type Positions = Map<HTMLElement, number>;

export const itemsOf = (list: HTMLElement) => [...list.children] as HTMLElement[];

export const positionsOf = (list: HTMLElement): Positions =>
  new Map(itemsOf(list).map((item) => [item, item.getBoundingClientRect().top]));

/** Cada elemento arranca de donde se veía y va a su lugar. Solo mueve `transform` (dirección de diseño, §8). */
export function slideFrom(before: Positions, list: HTMLElement) {
  const items = itemsOf(list);
  for (const { style } of items) {
    style.transition = 'none';
    style.transform = '';
  }
  const moves = items.map((item) => (before.get(item) ?? NaN) - item.getBoundingClientRect().top);
  items.forEach(({ style }, index) => {
    if (Math.abs(moves[index]!) >= 1) style.transform = `translateY(${moves[index]}px)`;
  });
  // Leer una medida obliga al navegador a tomar esas posiciones como el comienzo de la transición.
  void list.offsetHeight;
  for (const { style } of items) {
    style.transition = SLIDE;
    style.transform = '';
  }
}

/** Con `prefers-reduced-motion`, el token vale 1 ms. */
export const SLIDE = 'transform var(--dur-layout) var(--ease)';
