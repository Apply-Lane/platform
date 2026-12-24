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
    /** La parte que se ve, en coordenadas de la ventana. La barra del editor tapa lo de arriba, y su alto cambia. */
    visible: () => ({
      top:
        target.querySelector('[data-editor-bar]')?.getBoundingClientRect().bottom ??
        scroller?.getBoundingClientRect().top ??
        0,
      bottom: scroller?.getBoundingClientRect().bottom ?? window.innerHeight,
    }),
  };
}
