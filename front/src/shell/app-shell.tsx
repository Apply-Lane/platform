'use client';

import type { ReactNode } from 'react';
import type { SidebarLayout, Theme } from './preferences';
import { ShellProvider } from './shell-context';
import { Sidebar } from './sidebar';
import { Topbar } from './topbar';

/** Estructura de toda la app: sidebar a la izquierda; topbar y contenido a la derecha. */
export function AppShell({
  initialLayout,
  initialTheme,
  children,
}: {
  initialLayout: SidebarLayout;
  initialTheme: Theme;
  children: ReactNode;
}) {
  return (
    <ShellProvider initialLayout={initialLayout} initialTheme={initialTheme}>
      <div className="flex h-dvh">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col gap-300 overflow-y-auto px-300 pt-200 pb-300">
          <Topbar />
          <main className="flex flex-col gap-300">{children}</main>
        </div>
      </div>
    </ShellProvider>
  );
}
