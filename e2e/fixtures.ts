import AxeBuilder from '@axe-core/playwright';
import { test as base, expect, type Page } from '@playwright/test';

export type Theme = 'dark' | 'light';

export interface Options {
  theme: Theme;
  /** Los errores de consola que provoca el propio test, como un pedido cortado a propósito. */
  expectedErrors: RegExp | undefined;
  /** Otro sitio por el que pasa el recorrido, además de la app. */
  allowedOrigin: string | undefined;
}

// La traza y axe se inyectan en todos los marcos, y el del papel del CV no deja correr scripts. La app no lo provoca.
const FROM_TOOLS = /^Blocked script execution in '(about:blank|[^']*\/cv-preview)'/;

/** Si la app es otra que la de siempre y no se dice dónde está su API, no se limpia: sería la de otro stack. */
const API_URL =
  process.env.E2E_API_URL ??
  (process.env.E2E_BASE_URL ? undefined : `http://127.0.0.1:${process.env.API_PORT ?? '3001'}`);

/** La app se abre con los dos nombres, y al volver de ChatGPT pasa de uno al otro. */
const originsOf = (baseURL: string) => {
  const { origin } = new URL(baseURL);
  return [origin, origin.replace('//127.0.0.1', '//localhost')];
};

const CREATED_PATH = /^\/((?:base-cvs|job-postings)\/[0-9a-f]{8}-[0-9a-f-]{27})$/;

async function deleteCreated(path: string) {
  try {
    const response = await fetch(`${API_URL}/api/${path}`, { method: 'DELETE', signal: AbortSignal.timeout(10_000) });
    if (!response.ok && response.status !== 404) throw new Error(`el back contestó ${response.status}`);
  } catch (error) {
    // Sin fallar: taparía el error del test, si lo hubo.
    console.warn(`No se pudo borrar ${path}, creado por un test:`, error);
  }
}

// Cada test arranca en el modo de su proyecto y falla si hubo errores de consola o pedidos fuera de la app.
export const test = base.extend<Options & { created: Set<string>; guards: void }>({
  theme: ['dark', { option: true }],
  expectedErrors: [undefined, { option: true }],
  allowedOrigin: [undefined, { option: true }],

  /** Lo que se borra al terminar el test, como `base-cvs/<id>`. Lo que se abre en el navegador se anota solo. */
  created: async ({}, use) => {
    const created = new Set<string>();
    await use(created);
    if (API_URL) await Promise.all([...created].map(deleteCreated));
  },

  // Depende de `created`, así lo borra con el navegador ya cerrado: ningún guardado llega después.
  context: async ({ context, baseURL, theme, created }, use) => {
    await context.addCookies(originsOf(baseURL!).map((url) => ({ name: 'theme', value: theme, url })));
    context.on('page', (page) =>
      page.on('framenavigated', (frame) => {
        if (frame !== page.mainFrame()) return;
        const path = CREATED_PATH.exec(new URL(frame.url()).pathname)?.[1];
        if (path) created.add(path);
      }),
    );
    await use(context);
  },

  guards: [
    async ({ context, page, baseURL, expectedErrors, allowedOrigin }, use) => {
      const allowed = [...originsOf(baseURL!), allowedOrigin];
      const consoleErrors: string[] = [];
      const externalRequests: string[] = [];

      page.on('console', (message) => {
        if (message.type() === 'error' && !FROM_TOOLS.test(message.text())) consoleErrors.push(message.text());
      });
      page.on('pageerror', (error) => consoleErrors.push(error.message));
      await context.route(
        (url) => !allowed.includes(url.origin),
        (route) => {
          externalRequests.push(route.request().url());
          return route.abort('blockedbyclient');
        },
      );

      await use();

      expect.soft(externalRequests, 'pedidos a hosts que no son la app').toEqual([]);
      expect
        .soft(
          consoleErrors.filter((error) => !expectedErrors?.test(error)),
          'errores en la consola',
        )
        .toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** `goto` vuelve con el skeleton de las listas todavía en pantalla: sin esperar, se revisa la página sin ellas. */
export async function expectLoaded(page: Page) {
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('.skeleton')).toHaveCount(0);
}

// El evento `close` llega unos milisegundos después de cerrarse, y hasta entonces la app no saca el diálogo: si se
// reabre antes, ese evento lo cierra. `getByRole` no sirve: no cuenta un diálogo cerrado.
export const expectDialogGone = (page: Page) => expect(page.locator('dialog')).toHaveCount(0);

// A mitad de una transición de color, axe mide un contraste que el usuario no llega a leer.
export async function settleAnimations(page: Page) {
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity)
      .every((animation) => animation.playState !== 'running'),
  );
}

export async function expectScreenOk(page: Page) {
  await expect(page.locator('html')).not.toHaveAttribute('data-theme-switching');

  const overflowing = await page.evaluate(() =>
    [document.documentElement, ...document.querySelectorAll<HTMLElement>('body *')]
      .filter((element) => {
        const { overflowX } = getComputedStyle(element);
        const scrolls = element === document.documentElement || overflowX === 'auto' || overflowX === 'scroll';
        return scrolls && element.scrollWidth > element.clientWidth;
      })
      .map((element) => element.outerHTML.slice(0, 120)),
  );
  expect(overflowing, 'elementos con scroll horizontal').toEqual([]);

  await settleAnimations(page);
  const { violations } = await new AxeBuilder({ page }).analyze();
  const severe = violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map((violation) => ({
      rule: violation.id,
      impact: violation.impact,
      help: violation.help,
      targets: violation.nodes.map((node) => node.target.join(' ')),
    }));
  expect(severe, 'fallas de accesibilidad graves (axe)').toEqual([]);
}
