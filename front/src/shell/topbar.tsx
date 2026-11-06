'use client';

import { usePathname } from 'next/navigation';
import { Button } from '@/ui/button';
import { AccountMenu } from './account-menu';
import { Icon } from './icons';
import { areaForPath } from './areas';
import { useShell } from './shell-context';
import { SIDEBAR_ID } from './sidebar';
import { ThemeToggle } from './theme-toggle';

/** Topbar en pill de vidrio (Figma: Shell/Topbar). Sin buscador hasta que haya qué buscar. */
export function Topbar() {
  const { layout, toggleSidebar } = useShell();
  const area = areaForPath(usePathname());
  const expanded = layout === 'expanded';

  return (
    <header className="glass sticky top-0 z-10 flex h-[56px] shrink-0 items-center gap-200 rounded-full px-100 py-75">
      <button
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
      {/* La acción la habilita el ticket de cada sección. */}
      <Button disabled>{area.primaryAction}</Button>
      <ThemeToggle />
      <AccountMenu />
    </header>
  );
}
