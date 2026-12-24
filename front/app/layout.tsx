import { GeistMono } from 'geist/font/mono';
import { GeistSans } from 'geist/font/sans';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { Suspense, type ReactNode } from 'react';
import { BaseCvCount } from '@/base-cv/base-cv-count';
import { CvSessionsProvider } from '@/cv-editor/cv-sessions';
import { JobPostingCount } from '@/job-posting/job-posting-count';
import { CurrentLlmStatus } from '@/llm/llm-status-line';
import { AppShell } from '@/shell/app-shell';
import { parseSidebar, parseTheme, SIDEBAR_COOKIE, THEME_COOKIE } from '@/shell/preferences';
import { Skeleton } from '@/ui/skeleton';
import '@/styles/globals.css';

export const metadata: Metadata = { title: 'Apply Lane' };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const store = await cookies();
  const theme = parseTheme(store.get(THEME_COOKIE)?.value);
  const sidebar = parseSidebar(store.get(SIDEBAR_COOKIE)?.value);

  return (
    <html lang="es" data-theme={theme} className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body>
        <AppShell
          initialLayout={sidebar}
          initialTheme={theme}
          counts={{
            '/base-cvs': (
              <Suspense>
                <BaseCvCount />
              </Suspense>
            ),
            '/job-postings': (
              <Suspense>
                <JobPostingCount />
              </Suspense>
            ),
          }}
          llmStatus={
            <Suspense fallback={<Skeleton className="my-25 h-75 w-full rounded-full" />}>
              <CurrentLlmStatus />
            </Suspense>
          }
        >
          <CvSessionsProvider>{children}</CvSessionsProvider>
        </AppShell>
      </body>
    </html>
  );
}
