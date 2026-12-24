/** Lo que tapan las barras fijas de arriba. */
const STICKY_BARS = 140;

/** Quién se desplaza cuando `element` no entra: en la app no es la ventana sino el contenido, al lado de la sidebar. */
export function scrollerOf(element: HTMLElement) {
  let scroller = element.parentElement;
  while (scroller && !/auto|scroll/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement;
  const target = scroller ?? document.documentElement;

  return {
    offset: () => target.scrollTop,
    scrollBy(distance: number) {
      target.scrollTop += distance;
    },
    /** La parte que se ve, en coordenadas de la ventana. */
    visible: () => ({
      top: (scroller?.getBoundingClientRect().top ?? 0) + STICKY_BARS,
      bottom: scroller?.getBoundingClientRect().bottom ?? window.innerHeight,
    }),
  };
}
