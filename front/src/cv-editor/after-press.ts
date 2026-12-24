/**
 * Al salir de un campo con el mouse, lo que aparece antes de soltarlo corre lo de abajo y el clic se pierde: `update`
 * espera a que termine. Con el teclado corre enseguida.
 */
export function afterPress(update: () => void) {
  if (!document.querySelector(':active')) return update();
  const release = new AbortController();
  const onRelease = () => {
    release.abort();
    // El clic llega después de soltar.
    setTimeout(update);
  };
  for (const type of ['pointerup', 'pointercancel']) {
    window.addEventListener(type, onRelease, { signal: release.signal, capture: true });
  }
}
