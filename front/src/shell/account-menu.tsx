'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { LLM_SETTINGS_PATH } from '@/llm/provider';
import { Icon, type IconName } from './icons';
import { LocalAccountName } from './local-account';
import type { Theme } from './preferences';
import { useShell } from './shell-context';
import { centerOf } from './theme-toggle';

const modes: { theme: Theme; label: string; icon: IconName }[] = [
  { theme: 'dark', label: 'Modo oscuro', icon: 'moon' },
  { theme: 'light', label: 'Modo claro', icon: 'sun' },
];

const itemClass =
  'flex w-full items-center gap-100 rounded-r8 px-100 py-75 title-4 text-text-secondary focus-ring outline-none ' +
  'transition-[background-color,color,scale] duration-[var(--dur-color)] ease-brand active:scale-[.98] ' +
  'hover:bg-surface-secondary hover:text-text-primary focus-visible:bg-surface-secondary focus-visible:text-text-primary';

export function AccountMenu({ llmStatus }: { llmStatus: ReactNode }) {
  const [open, setOpen] = useState(false);
  const { theme, changeTheme } = useShell();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  function items() {
    return Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? []);
  }

  function close() {
    setOpen(false);
    buttonRef.current?.focus();
  }

  useEffect(() => {
    if (!open) return;
    items()[0]?.focus();
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !buttonRef.current?.contains(target)) setOpen(false);
    }
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  function onKeyDown(event: KeyboardEvent) {
    const list = items();
    const index = list.indexOf(document.activeElement as HTMLElement);
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      list[(index + 1) % list.length]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      list[(index - 1 + list.length) % list.length]?.focus();
    } else if (event.key === 'Tab') {
      setOpen(false);
    }
  }

  function choose(next: Theme, event: MouseEvent<HTMLElement>) {
    const origin = centerOf(event.currentTarget);
    close();
    if (next !== theme) changeTheme(next, origin);
  }

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-label="Menú de cuenta"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen(!open)}
        className="flex size-[36px] items-center justify-center rounded-full bg-surface-tertiary text-text-primary focus-ring transition-[background-color,scale] duration-[var(--dur-color)] ease-brand hover:bg-surface-secondary-hover active:scale-[.98]"
      >
        <Icon name="user" size={16} />
      </button>

      {open && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label="Cuenta"
          onKeyDown={onKeyDown}
          className="glass absolute top-full right-0 z-30 mt-75 flex w-[240px] flex-col gap-25 rounded-r16 p-75"
        >
          <LocalAccountName llmStatus={llmStatus} className="flex flex-col px-100 py-75" />
          <hr className="my-25 border-0 h-px bg-border-primary" />
          <div role="group" aria-label="Modo" className="flex flex-col gap-25">
            {modes.map((mode) => (
              <button
                key={mode.theme}
                type="button"
                role="menuitemradio"
                aria-checked={theme === mode.theme}
                tabIndex={-1}
                onClick={(event) => choose(mode.theme, event)}
                className={`${itemClass} ${theme === mode.theme ? 'text-text-primary' : ''}`}
              >
                <Icon name={mode.icon} />
                <span className="flex-1 text-left">{mode.label}</span>
                {theme === mode.theme && (
                  <span className="size-[8px] rounded-full bg-action-primary" aria-hidden="true" />
                )}
              </button>
            ))}
          </div>
          <hr className="my-25 border-0 h-px bg-border-primary" />
          <Link
            href={LLM_SETTINGS_PATH}
            role="menuitem"
            tabIndex={-1}
            onClick={() => setOpen(false)}
            className={itemClass}
          >
            <Icon name="plug" />
            Configurar LLM
          </Link>
          <Link href="/account" role="menuitem" tabIndex={-1} onClick={() => setOpen(false)} className={itemClass}>
            <Icon name="gear" />
            Ir a Cuenta
          </Link>
        </div>
      )}
    </div>
  );
}
