import { scrollerOf } from './items/scroller';
import { clearSlide } from './items/slide';

const CONTROL = ':is(input, select, textarea)';

/**
 * Lleva el foco a un elemento del CV y lo deja a la vista. `target` es su `id` o la ruta de un campo, un elemento, una
 * lista o una sección (`experience.0.role`). De una ruta que ya no existe va a lo que la contenía. Devuelve si encontró
 * algo. `caret` es dónde queda el cursor, si es un texto.
 */
export function reveal(target: string, caret?: number): boolean {
  const element = find(target);
  if (!element) return false;
  const active = document.activeElement;
  const inside = active instanceof HTMLElement && element.contains(active) && !element.matches('section');
  const focused = inside ? active : entryOf(element);
  focused.focus({ preventScroll: true, focusVisible: true });
  if (caret !== undefined && (focused instanceof HTMLTextAreaElement || focused instanceof HTMLInputElement)) {
    if (focused.type === 'text' || focused.type === 'textarea') focused.setSelectionRange(caret, caret);
  }
  bringIntoView(focused);
  return true;
}

function find(target: string): HTMLElement | undefined {
  // Como texto entre comillas: puede venir de un link y tener cualquier cosa.
  const exact = JSON.stringify(target);
  const named = document.querySelector<HTMLElement>(`[data-item=${exact}], [data-path=${exact}]`);
  if (named) return named;
  const inside = document.querySelector<HTMLElement>(`[data-path^=${JSON.stringify(`${target}.`)}]`);
  if (inside) return /\.\d+$/.test(target) ? (inside.closest<HTMLElement>('[data-item]') ?? inside) : inside;
  const parent = target.slice(0, Math.max(0, target.lastIndexOf('.')));
  return parent ? find(parent) : undefined;
}

/** Un elemento con un solo campo, como un bullet, se edita directo. */
function entryOf(element: HTMLElement): HTMLElement {
  if (element.matches(CONTROL)) return element;
  const controls = element.querySelectorAll<HTMLElement>(CONTROL);
  return controls.length === 1 || !element.hasAttribute('tabindex') ? (controls[0] ?? element) : element;
}

/** Lo que no entra se muestra desde arriba; lo que entra, en el medio. */
function bringIntoView(element: HTMLElement) {
  // A mitad de una animación mediría mal.
  for (let list = element.closest('ol'); list; list = list.parentElement?.closest('ol') ?? null) clearSlide(list);
  const scroller = scrollerOf(element);
  const { top, bottom, height } = element.getBoundingClientRect();
  const visible = scroller.visible();
  if (top >= visible.top && bottom <= visible.bottom) return;
  scroller.scrollBy(top - visible.top - Math.max(0, (visible.bottom - visible.top - height) / 2));
}
