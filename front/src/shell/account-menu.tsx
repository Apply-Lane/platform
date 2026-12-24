'use client';

import Link from 'next/link';
import type { MouseEvent, ReactNode } from 'react';
import { LLM_SETTINGS_PATH } from '@/llm/provider';
import { menuItem, useMenu } from '@/ui/use-menu';
import { Icon, type IconName } from './icons';
import { LocalAccountName } from './local-account';
import type { Theme } from './preferences';
import { useShell } from './shell-context';
import { centerOf } from './theme-toggle';

const modes: { theme: Theme; label: string; icon: IconName }[] = [
  { theme: 'dark', label: 'Modo oscuro', icon: 'moon' },
  { theme: 'light', label: 'Modo claro', icon: 'sun' },
];

export function AccountMenu({ llmStatus }: { llmStatus: ReactNode }) {
  const { theme, changeTheme } = useShell();
  const { open, close, dismiss, buttonProps, menuProps } = useMenu();

  function choose(next: Theme, event: MouseEvent<HTMLElement>) {
    const origin = centerOf(event.currentTarget);
    close();
    if (next !== theme) changeTheme(next, origin);
  }

  return (
    <div className="relative">
      <button
        {...buttonProps}
        aria-label="Menú de cuenta"
        className="flex size-[36px] items-center justify-center rounded-full bg-surface-tertiary text-text-primary focus-ring transition-[background-color,scale] duration-[var(--dur-color)] ease-brand hover:bg-surface-secondary-hover active:scale-[.98]"
      >
        <Icon name="user" size={16} />
      </button>

      {open && (
        <div
          {...menuProps}
          aria-label="Cuenta"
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
                className={`${menuItem} ${theme === mode.theme ? 'text-text-primary' : ''}`}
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
          <Link href={LLM_SETTINGS_PATH} role="menuitem" tabIndex={-1} onClick={dismiss} className={menuItem}>
            <Icon name="plug" />
            Configurar LLM
          </Link>
          <Link href="/account" role="menuitem" tabIndex={-1} onClick={dismiss} className={menuItem}>
            <Icon name="gear" />
            Ir a Cuenta
          </Link>
        </div>
      )}
    </div>
  );
}
