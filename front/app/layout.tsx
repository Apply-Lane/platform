import { GeistMono } from 'geist/font/mono';
import { GeistSans } from 'geist/font/sans';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import { AppShell } from '@/shell/app-shell';
import { parseSidebar, parseTheme, SIDEBAR_COOKIE, THEME_COOKIE } from '@/shell/preferences';
import '@/styles/globals.css';

export const metadata: Metadata = { title: 'Apply Lane' };

/** Modo y sidebar salen de las cookies: la página llega pintada con la elección del usuario. */
export default async function RootLayout({ children }: { children: ReactNode }) {
  const store = await cookies();
  const theme = parseTheme(store.get(THEME_COOKIE)?.value);
  const sidebar = parseSidebar(store.get(SIDEBAR_COOKIE)?.value);

  return (
    <html lang="es" data-theme={theme} className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body>
        <AppShell initialLayout={sidebar} initialTheme={theme}>
          {children}
        </AppShell>
      </body>
    </html>
  );
}
