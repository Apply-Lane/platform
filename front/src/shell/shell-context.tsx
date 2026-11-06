'use client';

import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { SIDEBAR_COOKIE, savePreference, type SidebarLayout } from './preferences';

interface ShellState {
  layout: SidebarLayout;
  toggleSidebar: () => void;
}

const ShellContext = createContext<ShellState | null>(null);

/** Estado compartido entre la sidebar y la topbar: si la navegación está colapsada. */
export function ShellProvider({ initialCollapsed, children }: { initialCollapsed: boolean; children: ReactNode }) {
  const [layout, setLayout] = useState<SidebarLayout>(initialCollapsed ? 'rail' : 'expanded');

  const toggleSidebar = useCallback(() => {
    setLayout((current) => {
      const next = current === 'rail' ? 'expanded' : 'rail';
      savePreference(SIDEBAR_COOKIE, next);
      return next;
    });
  }, []);

  return <ShellContext.Provider value={{ layout, toggleSidebar }}>{children}</ShellContext.Provider>;
}

export function useShell(): ShellState {
  const state = useContext(ShellContext);
  if (!state) throw new Error('useShell va dentro de <ShellProvider>');
  return state;
}
