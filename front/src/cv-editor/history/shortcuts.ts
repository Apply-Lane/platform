/**
 * Los atajos del sistema para deshacer y rehacer, y el «Deshacer» del menú del navegador o de un gesto: los dos usan el
 * historial del editor. El del navegador es de cada campo y no sabe nada de lo que cambió en el resto del CV.
 */
export function listenToShortcuts({
  run,
  compose,
}: {
  run: (action: 'undo' | 'redo') => void;
  compose: (composing: boolean) => void;
}): () => void {
  const listeners = new AbortController();
  const listen = <Type extends keyof WindowEventMap>(type: Type, listener: (event: WindowEventMap[Type]) => void) =>
    window.addEventListener(type, listener, { signal: listeners.signal });

  // Chrome no marca `isComposing` en el `historyUndo` que llega a mitad de una composición.
  let composing = false;
  const setComposing = (next: boolean) => {
    composing = next;
    compose(next);
  };

  listen('keydown', (event) => {
    const action = actionOf(event);
    if (!action || isElsewhere(event.target)) return;
    // Sin esto el navegador deshace además lo suyo.
    event.preventDefault();
    if (!composing) run(action);
  });
  listen('beforeinput', (event) => {
    if (!event.inputType.startsWith('history') || isElsewhere(event.target)) return;
    event.preventDefault();
    if (!composing) run(event.inputType === 'historyUndo' ? 'undo' : 'redo');
  });
  listen('compositionstart', () => setComposing(true));
  for (const type of ['compositionend', 'focusout'] as const) listen(type, () => setComposing(false));
  return () => listeners.abort();
}

export const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform);

function actionOf({ key, metaKey, ctrlKey, shiftKey, altKey }: KeyboardEvent): 'undo' | 'redo' | undefined {
  const [command, other] = isMac() ? [metaKey, ctrlKey] : [ctrlKey, metaKey];
  if (!command || other || altKey) return undefined;
  if (key.toLowerCase() === 'z') return shiftKey ? 'redo' : 'undo';
  // El otro atajo de Windows para rehacer.
  return key.toLowerCase() === 'y' && !shiftKey && !isMac() ? 'redo' : undefined;
}

/** Un campo que no es del CV tiene su propio deshacer, y un diálogo abierto tapa el editor. */
function isElsewhere(target: EventTarget | null): boolean {
  if (document.querySelector('dialog[open]')) return true;
  return target instanceof Element && target.matches('input, select, textarea') && !target.closest('[data-path]');
}
