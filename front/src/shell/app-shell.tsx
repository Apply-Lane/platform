'use client';

import { useRef, type ReactNode } from 'react';
import type { SidebarLayout, Theme } from './preferences';
import { ShellProvider, useShell } from './shell-context';
import { Sidebar } from './sidebar';
import { Topbar } from './topbar';
import { useScrollMemory } from './use-scroll-memory';

export function AppShell({
  initialLayout,
  initialTheme,
  counts,
  llmStatus,
  children,
}: {
  initialLayout: SidebarLayout;
  initialTheme: Theme;
  counts?: Record<string, ReactNode>;
  llmStatus?: ReactNode;
  children: ReactNode;
}) {
  return (
    <ShellProvider initialLayout={initialLayout} initialTheme={initialTheme}>
      <Frame counts={counts} llmStatus={llmStatus}>
        {children}
      </Frame>
    </ShellProvider>
  );
}

function Frame({
  counts,
  llmStatus,
  children,
}: {
  counts?: Record<string, ReactNode>;
  llmStatus: ReactNode;
  children: ReactNode;
}) {
  const { preferredLayout, drawerOpen } = useShell();
  const content = useRef<HTMLDivElement>(null);
  useScrollMemory(content);

  return (
    <div className="flex h-dvh" data-sidebar={preferredLayout} data-drawer={drawerOpen ? 'open' : 'closed'}>
      <Sidebar counts={counts} llmStatus={llmStatus} />
      <div
        ref={content}
        inert={drawerOpen}
        // `relative`: sin eso, los textos `sr-only` del contenido alargan la página por fuera de este recuadro.
        className="relative flex min-w-0 flex-1 flex-col gap-300 overflow-y-auto px-200 pt-200 pb-300 sm:px-300"
      >
        <Topbar llmStatus={llmStatus} />
        <main className="@container flex flex-col gap-300">{children}</main>
      </div>
    </div>
  );
}
