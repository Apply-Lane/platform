'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Fragment, type ReactNode } from 'react';
import { Icon, Logo } from './icons';
import { LocalAccountName } from './local-account';
import { areaForPath, areas } from './areas';
import { useShell } from './shell-context';

export const SIDEBAR_ID = 'sidebar';

export function Sidebar({ counts = {} }: { counts?: Record<string, ReactNode> }) {
  const { layout } = useShell();
  const current = areaForPath(usePathname());
  const rail = layout === 'rail';

  return (
    <aside
      id={SIDEBAR_ID}
      className={`flex h-full shrink-0 flex-col gap-400 border border-y-0 border-l-0 border-border-primary bg-surface-primary py-300 ${
        rail ? 'w-[72px] items-center px-100' : 'w-[240px] px-200'
      }`}
    >
      <div className={`flex items-center gap-100 ${rail ? '' : 'px-75'}`}>
        <span className="text-text-primary">
          <Logo />
        </span>
        <span className={rail ? 'sr-only' : 'body-4 text-text-primary'}>Apply Lane</span>
      </div>

      <nav aria-label="Principal" data-layout={layout} className="w-full">
        <ul className={`flex flex-col gap-25 ${rail ? 'items-center' : ''}`}>
          {areas.map((area) => {
            const active = area.href === current.href;
            return (
              <li key={area.href}>
                <Link
                  href={area.href}
                  aria-current={active ? 'page' : undefined}
                  aria-label={rail ? area.label : undefined}
                  className={`group relative flex items-center gap-100 rounded-full title-4 focus-ring transition-[background-color,color,scale] duration-[var(--dur-color)] ease-brand active:scale-[.98] ${
                    rail ? 'justify-center p-75' : 'w-full px-100 py-75'
                  } ${
                    active
                      ? 'bg-surface-inverted text-text-inverted'
                      : 'text-text-secondary hover:bg-surface-secondary hover:text-text-primary'
                  }`}
                >
                  <Icon name={area.icon} className="shrink-0" />
                  {rail ? (
                    <span
                      key="tooltip"
                      role="tooltip"
                      className="pointer-events-none absolute left-full z-20 ml-100 rounded-full bg-surface-inverted px-75 py-25 caption-4 whitespace-nowrap text-text-inverted opacity-0 transition-opacity duration-[var(--dur-color)] ease-brand group-hover:opacity-100 group-focus-visible:opacity-100"
                    >
                      {area.label}
                    </span>
                  ) : (
                    <Fragment key="label">
                      <span className="min-w-0 flex-1">{area.label}</span>
                      {counts[area.href]}
                    </Fragment>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="flex-1" />

      <div
        className={`flex items-center gap-100 rounded-full border border-border-primary ${rail ? 'p-25' : 'w-full p-75'}`}
      >
        <span className="flex size-[32px] shrink-0 items-center justify-center rounded-full bg-surface-tertiary text-text-primary">
          <Icon name="user" size={16} />
        </span>
        <LocalAccountName className={rail ? 'sr-only' : 'flex min-w-0 flex-col'} />
      </div>
    </aside>
  );
}
