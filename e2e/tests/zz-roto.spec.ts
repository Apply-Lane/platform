import { expectScreenOk, test } from '../fixtures';

// PRUEBA, NO MERGEAR: cada test rompe a propósito una de las guardas.
test('error de consola a propósito', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => console.error('error a propósito'));
});

test('pedido a un dominio externo a propósito', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => fetch('https://example.com/').catch(() => undefined));
  await page.waitForTimeout(500);
});

test('botón sin nombre a propósito', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => document.querySelector('main')!.append(document.createElement('button')));
  await expectScreenOk(page);
});
