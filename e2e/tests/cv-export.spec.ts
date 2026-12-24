import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import type { Page, TestInfo } from '@playwright/test';
import { expect, expectScreenOk, test } from '../fixtures';
import { readPdf } from '../pdf';

const exportButton = (page: Page) => page.getByRole('button', { name: /^Export/ });
const summary = (page: Page) => page.getByRole('textbox', { name: 'Resumen' });
// La app tiene otro, vacío, que anuncia los cambios de ruta.
const alert = (page: Page) => page.getByRole('main').getByRole('alert');

async function openNewCv(page: Page, name = `Exportar ${randomUUID().slice(0, 8)}`) {
  await page.goto('/base-cvs/new');
  await page.getByLabel('Nombre').fill(name);
  await page.getByRole('button', { name: 'Crear CV base' }).click();
  await expect(page.getByLabel('Nombre completo')).toBeEditable();
}

/** Para lo que se ve igual en todos los tamaños y modos. */
const once = (testInfo: TestInfo) => test.skip(testInfo.project.name !== 'notebook-dark', 'No depende del tamaño.');

test.describe('Exportar un CV', () => {
  test('baja un PDF con lo que se ve, también lo que faltaba guardar, y una sola vez', async ({ page }, testInfo) => {
    once(testInfo);
    await openNewCv(page, 'Backend / español');
    await page.getByLabel('Nombre completo').fill('Ana Sofía Núñez');
    await page.getByLabel('Email').fill('ana@example.com');
    await summary(page).fill('Construyo servicios confiables.');
    const downloads: string[] = [];
    page.on('download', (download) => downloads.push(download.suggestedFilename()));
    const downloading = page.waitForEvent('download');

    await exportButton(page).dblclick();

    const file = await (await downloading).path();
    const { pages, language } = await readPdf(await readFile(file));
    expect(pages).toHaveLength(1);
    expect(pages[0]).toContain('Ana Sofía Núñez');
    expect(pages[0]).toContain('ana@example.com');
    expect(pages[0]).toContain('Construyo servicios confiables.');
    expect(language).toBe('es');
    await expect(exportButton(page)).toHaveText('Exportar PDF');
    await expect(exportButton(page)).not.toHaveAttribute('aria-disabled');
    await expect(alert(page)).toHaveCount(0);
    expect(downloads).toEqual(['Ana Sofía Núñez - Backend - español.pdf']);
    await expectScreenOk(page);
  });

  test('mientras exporta el botón queda deshabilitado y se puede seguir editando', async ({ page }) => {
    await openNewCv(page);
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route('**/base-cvs/*/exports', async (route) => {
      await held;
      await route.continue();
    });

    await exportButton(page).click();

    await expect(exportButton(page)).toHaveText('Exportando PDF');
    await expect(exportButton(page)).toBeDisabled();
    await expectScreenOk(page);
    await summary(page).fill('Sigo escribiendo.');
    await expect(summary(page)).toHaveValue('Sigo escribiendo.');
    const downloading = page.waitForEvent('download');
    release();
    await downloading;
    await expect(exportButton(page)).toHaveText('Exportar PDF');
  });

  test('si el servicio que arma el PDF no responde, dice qué hacer y se puede volver a exportar', async ({
    page,
  }, testInfo) => {
    once(testInfo);
    await openNewCv(page);
    // Que un contenedor caído dé este error lo comprueba scripts/pdf-down.sh.
    await page.route('**/base-cvs/*/exports', (route) =>
      route.fulfill({
        json: {
          ok: false,
          error: {
            code: 'pdf_unavailable',
            message:
              'No pudimos generar el PDF: el servicio que lo arma no responde. Revisá que la app esté levantada completa y volvé a intentar.',
            fields: {},
          },
        },
      }),
    );

    await exportButton(page).click();

    await expect(alert(page)).toContainText('Revisá que la app esté levantada completa');
    await expectScreenOk(page);
    await page.unroute('**/base-cvs/*/exports');
    const downloading = page.waitForEvent('download');
    await exportButton(page).click();
    await downloading;
    await expect(alert(page)).toHaveCount(0);
  });

  test.describe('sin poder guardar', () => {
    test.use({ expectedErrors: /status of 502/ });

    test('no exporta la versión anterior, y lo dice', async ({ page }) => {
      await openNewCv(page);
      await page.route('**/base-cvs/*/content', (route) => route.fulfill({ status: 502, body: 'Bad gateway' }));
      let exports = 0;
      page.on('request', (request) => {
        if (request.url().endsWith('/exports')) exports++;
      });
      await summary(page).fill('Sin guardar.');

      await exportButton(page).click();

      await expect(alert(page)).toHaveText(
        'No se exportó: hay cambios sin guardar. Cuando se guarden, volvé a exportar.',
      );
      await expectScreenOk(page);
      expect(exports).toBe(0);
      await page.unroute('**/base-cvs/*/content');
      // El reintento automático le puede ganar al clic: ahí el botón ya no está, y también vale.
      await page
        .getByRole('button', { name: 'Reintentar' })
        .click({ timeout: 2000 })
        .catch(() => {});
      await expect(alert(page)).toHaveCount(0);
    });
  });
});
