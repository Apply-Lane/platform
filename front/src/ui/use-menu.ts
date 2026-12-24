'use client';

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';

/** Un botón que abre un menú, con el teclado de un menú: flechas, Inicio, Fin, Escape y Tab. */
export function useMenu() {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const id = useId();

  const items = () => Array.from(menu.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? []);

  /** Cierra y devuelve el foco al botón. */
  function close() {
    setOpen(false);
    button.current?.focus();
  }

  useEffect(() => {
    if (!open) return;
    items()[0]?.focus();
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (!menu.current?.contains(target) && !button.current?.contains(target)) setOpen(false);
    }
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Tab') {
      // El foco pasa al botón, y de ahí el navegador lo lleva a lo que sigue: la opción que lo tenía desaparece.
      close();
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    const list = items();
    const index = list.indexOf(document.activeElement as HTMLElement);
    const next = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: -1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    list.at(next % list.length)?.focus();
  }

  return {
    open,
    close,
    /** Cierra sin mover el foco: la opción lleva a otra pantalla. */
    dismiss: () => setOpen(false),
    buttonProps: {
      ref: button,
      type: 'button',
      'aria-haspopup': 'menu',
      'aria-expanded': open,
      'aria-controls': open ? id : undefined,
      onClick: () => setOpen(!open),
    } as const,
    menuProps: { ref: menu, id, role: 'menu', onKeyDown } as const,
  };
}

export const menuItem =
  'flex min-h-[44px] w-full items-center gap-100 rounded-r8 px-100 py-75 title-4 text-text-secondary focus-ring outline-none ' +
  'transition-[background-color,color,scale] duration-[var(--dur-color)] ease-brand active:scale-[.98] ' +
  'hover:bg-surface-secondary hover:text-text-primary focus-visible:bg-surface-secondary focus-visible:text-text-primary';
