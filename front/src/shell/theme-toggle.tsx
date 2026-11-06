'use client';

import type { MouseEvent } from 'react';
import { Icon } from './icons';
import { useShell } from './shell-context';

/** Centro de un elemento: de ahí sale la onda del cambio de modo. */
export function centerOf(element: Element) {
  const rect = element.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

/** Botón de la topbar que alterna entre modo oscuro y claro, con la onda que sale de él. */
export function ThemeToggle() {
  const { theme, changeTheme } = useShell();
  const next = theme === 'dark' ? 'light' : 'dark';

  function onClick(event: MouseEvent<HTMLButtonElement>) {
    changeTheme(next, centerOf(event.currentTarget));
  }

  return (
    <button
      type="button"
      aria-label={next === 'light' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
      onClick={onClick}
      className="flex size-[36px] shrink-0 items-center justify-center rounded-full border border-border-primary bg-surface-primary text-icon-default focus-ring transition-[background-color,scale] duration-[var(--dur-color)] ease-brand hover:bg-surface-primary-hover active:scale-[.98]"
    >
      <Icon name={next === 'light' ? 'sun' : 'moon'} />
    </button>
  );
}
