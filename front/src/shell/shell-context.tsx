'use client';

import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { applyTheme, SIDEBAR_COOKIE, savePreference, type SidebarLayout, type Theme } from './preferences';
import { revealTheme, type RevealOrigin } from './theme-reveal';

interface ShellState {
  layout: SidebarLayout;
  toggleSidebar: () => void;
  theme: Theme;
  /** Cambia el modo. Con `origin`, el modo nuevo se revela con una onda que sale de ese punto. */
  changeTheme: (next: Theme, origin?: RevealOrigin) => void;
}

const ShellContext = createContext<ShellState | null>(null);

/** Estado compartido del shell: si la navegación está colapsada y el modo actual. */
export function ShellProvider({
  initialLayout,
  initialTheme,
  children,
}: {
  initialLayout: SidebarLayout;
  initialTheme: Theme;
  children: ReactNode;
}) {
  const [layout, setLayout] = useState<SidebarLayout>(initialLayout);
  const [theme, setTheme] = useState<Theme>(initialTheme);

  const toggleSidebar = useCallback(() => {
    setLayout((current) => {
      const next = current === 'rail' ? 'expanded' : 'rail';
      savePreference(SIDEBAR_COOKIE, next);
      return next;
    });
  }, []);

  const changeTheme = useCallback((next: Theme, origin?: RevealOrigin) => {
    revealTheme(() => {
      applyTheme(next);
      setTheme(next);
    }, origin);
  }, []);

  return (
    <ShellContext.Provider value={{ layout, toggleSidebar, theme, changeTheme }}>{children}</ShellContext.Provider>
  );
}

export function useShell(): ShellState {
  const state = useContext(ShellContext);
  if (!state) throw new Error('useShell va dentro de <ShellProvider>');
  return state;
}
