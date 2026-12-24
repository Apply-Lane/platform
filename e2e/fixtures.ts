import AxeBuilder from '@axe-core/playwright';
import { test as base, expect, type Page } from '@playwright/test';

export type Theme = 'dark' | 'light';

export interface Options {
  theme: Theme;
  /** Los errores de consola que provoca el propio test, como un pedido cortado a propósito. */
  expectedErrors: RegExp | undefined;
}

// La traza y axe se inyectan en todos los marcos, y el del papel del CV no deja correr scripts. La app no lo provoca.
const FROM_TOOLS = /^Blocked script execution in '(about:blank|[^']*\/cv-preview)'/;

// Cada test arranca en el modo de su proyecto y falla si hubo errores de consola o pedidos fuera de la app.
export const test = base.extend<Options & { guards: void }>({
  theme: ['dark', { option: true }],
  expectedErrors: [undefined, { option: true }],

  context: async ({ context, baseURL, theme }, use) => {
    await context.addCookies([{ name: 'theme', value: theme, url: baseURL! }]);
    await use(context);
  },

  guards: [
    async ({ context, page, baseURL, expectedErrors }, use) => {
      const appOrigin = new URL(baseURL!).origin;
      const consoleErrors: string[] = [];
      const externalRequests: string[] = [];

      page.on('console', (message) => {
        if (message.type() === 'error' && !FROM_TOOLS.test(message.text())) consoleErrors.push(message.text());
      });
      page.on('pageerror', (error) => consoleErrors.push(error.message));
      await context.route(
        (url) => url.origin !== appOrigin,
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
