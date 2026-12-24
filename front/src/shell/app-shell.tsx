'use client';

import type { ReactNode } from 'react';
import type { SidebarLayout, Theme } from './preferences';
import { ShellProvider, useShell } from './shell-context';
import { Sidebar } from './sidebar';
import { Topbar } from './topbar';

export function AppShell({
  initialLayout,
  initialTheme,
  jobPostingCount,
  children,
}: {
  initialLayout: SidebarLayout;
  initialTheme: Theme;
  jobPostingCount?: ReactNode;
  children: ReactNode;
}) {
  return (
    <ShellProvider initialLayout={initialLayout} initialTheme={initialTheme}>
      <Frame jobPostingCount={jobPostingCount}>{children}</Frame>
    </ShellProvider>
  );
}

function Frame({ jobPostingCount, children }: { jobPostingCount: ReactNode; children: ReactNode }) {
  const { preferredLayout, drawerOpen } = useShell();

  return (
    <div className="flex h-dvh" data-sidebar={preferredLayout} data-drawer={drawerOpen ? 'open' : 'closed'}>
      <Sidebar counts={{ '/ofertas': jobPostingCount }} />
      <div
        inert={drawerOpen}
        className="flex min-w-0 flex-1 flex-col gap-300 overflow-y-auto px-200 pt-200 pb-300 sm:px-300"
      >
        <Topbar />
        <main className="@container flex flex-col gap-300">{children}</main>
      </div>
    </div>
  );
}
