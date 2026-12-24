'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { Button, ButtonLink } from '@/ui/button';
import { AccountMenu } from './account-menu';
import { Icon } from './icons';
import { areaForPath } from './areas';
import { useShell } from './shell-context';
import { SIDEBAR_ID, SIDEBAR_TOGGLE_ID } from './sidebar';
import { ThemeToggle } from './theme-toggle';

export function Topbar({ llmStatus }: { llmStatus: ReactNode }) {
  const { layout, toggleSidebar } = useShell();
  const pathname = usePathname();
  const area = areaForPath(pathname);
  const expanded = layout === 'expanded';
  // Adentro de una oferta, el botón primario es el de analizar: hay uno por vista.
  const secondary = area.href === '/job-postings' && pathname !== area.href;

  return (
    <header className="glass-bar [--bar-gap:var(--space-200)] sticky top-0 z-10 flex h-[56px] shrink-0 items-center gap-75 rounded-full px-100 sm:gap-200 py-75">
      <button
        id={SIDEBAR_TOGGLE_ID}
        type="button"
        aria-label={expanded ? 'Colapsar navegación' : 'Expandir navegación'}
        aria-expanded={expanded}
        aria-controls={SIDEBAR_ID}
        onClick={toggleSidebar}
        className="flex size-[36px] shrink-0 items-center justify-center rounded-full border border-border-primary bg-surface-primary text-icon-default focus-ring transition-[background-color,scale] duration-[var(--dur-color)] ease-brand hover:bg-surface-primary-hover active:scale-[.98]"
      >
        <Icon name="menu" />
      </button>
      <div className="flex-1" />
      {!area.primaryActionHref ? (
        <Button disabled>{area.primaryAction}</Button>
      ) : (
        pathname !== area.primaryActionHref && (
          <ButtonLink variant={secondary ? 'secondary' : 'primary'} href={area.primaryActionHref}>
            {area.primaryAction}
          </ButtonLink>
        )
      )}
      {/* En pantallas chicas no entra; el menú de cuenta tiene la misma opción. */}
      <div className="max-sm:hidden">
        <ThemeToggle />
      </div>
      <AccountMenu llmStatus={llmStatus} />
    </header>
  );
}
