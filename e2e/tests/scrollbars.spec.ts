import { randomUUID } from 'node:crypto';
import { chromium } from '@playwright/test';
import { expect, test } from '../fixtures';

// Playwright esconde las barras de desplazamiento, y en Windows, y en una Mac con un mouse, ocupan lugar.
test('con las barras de desplazamiento a la vista, el papel no parpadea ni se desplaza por dentro', async ({
  baseURL,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'notebook-dark', 'Las barras son iguales en todos los modos.');
  const browser = await chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'] });
  try {
    const page = await browser.newPage({ baseURL, viewport: { width: 1240, height: 900 } });
    await page.goto('/base-cvs/new');
    await page.getByLabel('Nombre').fill(`Barras ${randomUUID().slice(0, 8)}`);
    await page.getByRole('button', { name: 'Crear CV base' }).click();
    await page.getByLabel('Nombre completo').fill('Ana Ejemplo');
    const paper = page.frameLocator('iframe[title="Vista previa del CV"]').locator('main');
    await expect(paper).toContainText('Ana Ejemplo');

    // Los altos en que el papel entra justo: con la barra, más angosto, entra; sin ella, no.
    for (let height = 850; height <= 940; height += 10) {
      await page.setViewportSize({ width: 1240, height });
      const widths = await page.getByRole('group', { name: 'Papel del CV' }).evaluate(async (box) => {
        const seen = new Set<number>();
        for (let frame = 0; frame < 60; frame++) {
          await new Promise((resolve) => requestAnimationFrame(resolve));
          if (frame >= 10) seen.add(box.clientWidth);
        }
        return [...seen];
      });
      expect(widths, `ventana de ${height} px`).toHaveLength(1);
    }

    const colors = await page
      .getByRole('textbox', { name: 'Resumen' })
      .evaluate((field) => [getComputedStyle(field).scrollbarColor, getComputedStyle(document.body).scrollbarColor]);
    expect(colors[0]).toMatch(/rgba\(0, 0, 0, 0\)$/);
    expect(colors[1]).toBe(colors[0]);

    const inside = await paper.evaluate(({ ownerDocument: { defaultView, documentElement } }) => ({
      vertical: defaultView!.innerWidth - documentElement.clientWidth,
      horizontal: defaultView!.innerHeight - documentElement.clientHeight,
    }));
    expect(inside).toEqual({ vertical: 0, horizontal: 0 });
  } finally {
    await browser.close();
  }
});
