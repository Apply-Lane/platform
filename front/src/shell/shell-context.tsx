'use client';

import { usePathname } from 'next/navigation';
import { createContext, useCallback, useContext, useState, useSyncExternalStore, type ReactNode } from 'react';
import { applyTheme, SIDEBAR_COOKIE, savePreference, type SidebarLayout, type Theme } from './preferences';
import { revealTheme, type RevealOrigin } from './theme-reveal';

/** El mismo corte que usa la variante `rail` de globals.css. */
const NARROW = '(width < 64rem)';

function narrowQuery() {
  return typeof window.matchMedia === 'function' ? window.matchMedia(NARROW) : null;
}

function subscribeToNarrow(onChange: () => void) {
  const query = narrowQuery();
  query?.addEventListener('change', onChange);
  return () => query?.removeEventListener('change', onChange);
}

interface ShellState {
  /** Lo que se ve: en pantallas angostas, la sidebar es un rail hasta que se abre encima del contenido. */
  layout: SidebarLayout;
  /** Lo que eligió el usuario para pantallas anchas. */
  preferredLayout: SidebarLayout;
  drawerOpen: boolean;
  closeDrawer: () => void;
  toggleSidebar: () => void;
  theme: Theme;
  changeTheme: (next: Theme, origin?: RevealOrigin) => void;
}

const ShellContext = createContext<ShellState | null>(null);

export function ShellProvider({
  initialLayout,
  initialTheme,
  children,
}: {
  initialLayout: SidebarLayout;
  initialTheme: Theme;
  children: ReactNode;
}) {
  const [preferredLayout, setPreferredLayout] = useState<SidebarLayout>(initialLayout);
  const pathname = usePathname();
  const [drawerPath, setDrawerPath] = useState<string | null>(null);
  const narrow = useSyncExternalStore(
    subscribeToNarrow,
    () => narrowQuery()?.matches ?? false,
    () => false,
  );
  const drawerOpen = narrow && drawerPath === pathname;
  const layout = narrow ? (drawerOpen ? 'expanded' : 'rail') : preferredLayout;
  const [theme, setTheme] = useState<Theme>(initialTheme);

  const toggleSidebar = useCallback(() => {
    if (narrow) {
      setDrawerPath(drawerOpen ? null : pathname);
      return;
    }
    const next = preferredLayout === 'rail' ? 'expanded' : 'rail';
    savePreference(SIDEBAR_COOKIE, next);
    setPreferredLayout(next);
  }, [narrow, drawerOpen, pathname, preferredLayout]);

  const closeDrawer = useCallback(() => setDrawerPath(null), []);

  const changeTheme = useCallback((next: Theme, origin?: RevealOrigin) => {
    revealTheme(() => {
      applyTheme(next);
      setTheme(next);
    }, origin);
  }, []);

  return (
    <ShellContext.Provider
      value={{ layout, preferredLayout, drawerOpen, closeDrawer, toggleSidebar, theme, changeTheme }}
    >
      {children}
    </ShellContext.Provider>
  );
}

export function useShell(): ShellState {
  const state = useContext(ShellContext);
  if (!state) throw new Error('useShell va dentro de <ShellProvider>');
  return state;
}
