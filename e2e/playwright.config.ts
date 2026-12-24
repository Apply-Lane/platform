import { defineConfig, devices } from '@playwright/test';
import type { Options } from './fixtures';

const baseURL = process.env.E2E_BASE_URL ?? `http://127.0.0.1:${process.env.WEB_PORT ?? '3000'}`;

const sizes = {
  notebook: { width: 1280, height: 800 },
  desktop: { width: 1440, height: 900 },
};

const themes = ['dark', 'light'] as const;

export default defineConfig<Options>({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  // Por defecto es la mitad de los núcleos: en la CI, uno solo.
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI
    ? [['github'], ['list'], ['html', { open: 'never' }]]
    : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    locale: 'es-AR',
    timezoneId: 'America/Argentina/Buenos_Aires',
    // En la CI la traza solo si falla: los artefactos de un repo privado en plan Free comparten 500 MB.
    trace: process.env.CI ? 'retain-on-failure' : 'on',
    video: 'on',
    screenshot: 'on',
  },
  projects: Object.entries(sizes).flatMap(([size, viewport]) =>
    themes.map((theme) => ({
      name: `${size}-${theme}`,
      use: { ...devices['Desktop Chrome'], viewport, colorScheme: theme, theme },
    })),
  ),
});
