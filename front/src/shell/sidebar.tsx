'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';
import { Icon, Logo } from './icons';
import { LocalAccountName } from './local-account';
import { areaForPath, areas } from './areas';
import { useShell } from './shell-context';

export const SIDEBAR_ID = 'sidebar';
export const SIDEBAR_TOGGLE_ID = 'sidebar-toggle';

export function Sidebar({ counts = {}, llmStatus }: { counts?: Record<string, ReactNode>; llmStatus: ReactNode }) {
  const { layout, drawerOpen, closeDrawer } = useShell();
  const current = areaForPath(usePathname());
  const sidebar = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!drawerOpen) return;
    sidebar.current?.querySelector<HTMLElement>('[aria-current="page"]')?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeDrawer();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.getElementById(SIDEBAR_TOGGLE_ID)?.focus();
    };
  }, [drawerOpen, closeDrawer]);

  return (
    <div className="relative z-20 w-0 shrink-0 sm:w-[72px] lg:w-auto">
      {drawerOpen && (
        <button
          type="button"
          aria-label="Cerrar navegación"
          onClick={closeDrawer}
          className="fixed inset-0 bg-surface-base/70"
        />
      )}
      <aside
        ref={sidebar}
        id={SIDEBAR_ID}
        className={`relative flex h-full w-[240px] flex-col gap-400 overflow-y-auto border border-y-0 border-l-0 border-border-primary bg-surface-primary px-200 py-300 rail:w-[72px] rail:items-center rail:overflow-visible rail:px-100 ${
          drawerOpen ? '' : 'max-sm:hidden'
        }`}
      >
        <div className="flex items-center gap-100 px-75 rail:px-0">
          <span className="text-text-primary">
            <Logo />
          </span>
          <span className="body-4 text-text-primary rail:sr-only">Apply Lane</span>
        </div>

        <nav aria-label="Principal" data-layout={layout} className="w-full">
          <ul className="flex flex-col gap-25 rail:items-center">
            {areas.map((area) => {
              const active = area.href === current.href;
              return (
                <li key={area.href}>
                  <Link
                    href={area.href}
                    aria-current={active ? 'page' : undefined}
                    onClick={closeDrawer}
                    className={`group relative flex w-full items-center gap-100 rounded-full px-100 py-75 title-4 focus-ring transition-[background-color,color,scale] duration-[var(--dur-color)] ease-brand active:scale-[.98] rail:w-auto rail:justify-center rail:p-75 ${
                      active
                        ? 'bg-surface-inverted text-text-inverted'
                        : 'text-text-secondary hover:bg-surface-secondary hover:text-text-primary'
                    }`}
                  >
                    <Icon name={area.icon} className="shrink-0" />
                    <span className="min-w-0 flex-1 rail:sr-only">{area.label}</span>
                    <span className="contents rail:hidden">{counts[area.href]}</span>
                    <span
                      aria-hidden="true"
                      data-tooltip
                      className="pointer-events-none absolute left-full z-20 ml-100 hidden rounded-full bg-surface-inverted px-75 py-25 caption-4 whitespace-nowrap text-text-inverted opacity-0 transition-opacity duration-[var(--dur-color)] ease-brand group-hover:opacity-100 group-focus-visible:opacity-100 rail:block"
                    >
                      {area.label}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex-1" />

        <div className="flex w-full items-center gap-100 rounded-r24 border border-border-primary p-75 rail:w-auto rail:p-25">
          <span className="flex size-[32px] shrink-0 items-center justify-center rounded-full bg-surface-tertiary text-text-primary">
            <Icon name="user" size={16} />
          </span>
          <LocalAccountName llmStatus={llmStatus} className="flex min-w-0 flex-col rail:sr-only" />
        </div>
      </aside>
    </div>
  );
}
