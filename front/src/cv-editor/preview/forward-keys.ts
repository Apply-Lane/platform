/** Después de un clic en el papel, las teclas llegan a su documento: sin esto, los atajos del editor no andarían. */
export function forwardKeys(paper: Document): () => void {
  function forward(event: KeyboardEvent) {
    if (!window.dispatchEvent(new KeyboardEvent('keydown', event))) event.preventDefault();
  }
  paper.addEventListener('keydown', forward);
  return () => paper.removeEventListener('keydown', forward);
}
