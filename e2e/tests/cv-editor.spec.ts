import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { expect, expectScreenOk, test } from '../fixtures';

const paper = (page: Page) => page.frameLocator('iframe[title="Vista previa del CV"]').locator('main');
const status = (page: Page, text: string | RegExp) => page.getByRole('status').filter({ hasText: text });
const summary = (page: Page) => page.getByRole('textbox', { name: 'Resumen' });

async function openNewCv(page: Page) {
  const name = `Editor ${randomUUID().slice(0, 8)}`;
  await page.goto('/base-cvs/new');
  await page.getByLabel('Nombre').fill(name);
  await page.getByRole('button', { name: 'Crear CV base' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
  await expect(page.getByLabel('Nombre completo')).toBeEditable();
}

/** Corta los guardados, que son acciones de Next, y deja pasar la vista previa. Devuelve cómo restablecerlos. */
async function cutSaves(page: Page) {
  const isPage = (url: URL) => url.pathname.startsWith('/base-cvs/');
  await page.route(isPage, (route) =>
    route.request().method() === 'POST' ? route.abort('connectionrefused') : route.fallback(),
  );
  return () => page.unroute(isPage);
}

test.describe('Editor de CV', () => {
  test('edita contacto y resumen, lo ve en el papel y lo encuentra igual al recargar', async ({ page }) => {
    await openNewCv(page);
    await expect(paper(page)).toBeEmpty();
    await expectScreenOk(page);

    await page.getByLabel('Nombre completo').fill('Ana Ejemplo');
    await page.getByLabel('Título').fill('Desarrolladora backend');
    await page.getByLabel('Email').fill('ana@example.com');
    await page.getByLabel('Teléfono').fill('+54 9 11 5555-0100');
    await page.getByLabel('Ubicación').fill('Córdoba, Argentina');
    await page.getByRole('button', { name: 'Agregar link' }).click();
    await page.keyboard.type('https://github.com/ana-ejemplo');
    await expect(paper(page).getByRole('heading', { name: 'Ana Ejemplo' })).toBeVisible();
    await expect(paper(page)).toContainText('github.com/ana-ejemplo');
    await expect(paper(page)).not.toContainText('Resumen');

    await summary(page).fill('Construyo <b>servicios</b> confiables.');
    await expect(paper(page)).toContainText('Construyo <b>servicios</b> confiables.');
    await expect(status(page, 'Guardado')).toBeVisible();
    await expectScreenOk(page);

    await page.reload();
    await expect(summary(page)).toHaveValue('Construyo <b>servicios</b> confiables.');
    await expect(page.getByRole('textbox', { name: 'Link 1' })).toHaveValue('https://github.com/ana-ejemplo');
    await expect(paper(page)).toContainText('Desarrolladora backend');
  });

  test('un email y un teléfono inválidos se marcan y se guardan igual', async ({ page }) => {
    await openNewCv(page);
    await page.getByLabel('Email').fill('ana@');
    await page.getByLabel('Teléfono').fill('consultar');
    await summary(page).fill('Backend.');

    await expect(page.getByLabel('Email')).toHaveAccessibleDescription(/No parece un email/);
    await expect(page.getByLabel('Teléfono')).toHaveAccessibleDescription(/No parece un teléfono/);
    await expect(status(page, 'Guardado')).toBeVisible();
    await expectScreenOk(page);

    await page.reload();
    await expect(page.getByLabel('Email')).toHaveValue('ana@');
    await expect(page.getByLabel('Email')).toHaveAccessibleDescription(/No parece un email/);
    await expect(summary(page)).toHaveValue('Backend.');
  });

  test('el papel es blanco en los dos modos y entra completo en su columna', async ({ page }) => {
    await openNewCv(page);
    const frame = page.locator('iframe[title="Vista previa del CV"]');
    await expect(frame).toBeVisible();

    const background = await paper(page).evaluate((main) => getComputedStyle(main.ownerDocument.body).backgroundColor);
    expect(background).toBe('rgb(255, 255, 255)');
    const paperBox = (await frame.boundingBox())!;
    const column = (await page.getByRole('group', { name: 'Papel del CV' }).boundingBox())!;
    expect(paperBox.x).toBeGreaterThanOrEqual(column.x);
    expect(paperBox.x + paperBox.width).toBeLessThanOrEqual(column.x + column.width);
    expect(paperBox.width).toBeGreaterThan(column.width * 0.9);
  });

  test('un CV largo muestra dónde empieza cada página', async ({ page }) => {
    await openNewCv(page);
    await summary(page).fill(Array.from({ length: 130 }, (_, index) => `Línea ${index + 1}`).join('\n'));

    await expect(page.getByText('3 páginas')).toBeVisible();
    await expect(page.getByText('Pág. 3')).toBeAttached();
    await page.getByRole('group', { name: 'Papel del CV' }).focus();
    await page.keyboard.press('End');
    await expect(page.getByText('Pág. 3')).toBeInViewport();
    await expectScreenOk(page);
  });

  test('el mismo CV en dos pestañas no se pisa: la segunda avisa y se puede recargar', async ({ page, context }) => {
    await openNewCv(page);
    const other = await context.newPage();
    await other.goto(page.url());
    await expect(summary(other)).toBeEditable();
    await summary(page).fill('Desde la primera pestaña.');
    await expect(status(page, 'Guardado')).toBeVisible();

    await summary(other).fill('Desde la segunda pestaña.');
    await expect(status(other, 'Este CV cambió en otra pestaña')).toBeVisible();
    await expect(summary(other)).toHaveValue('Desde la segunda pestaña.');
    await expectScreenOk(other);

    await other.getByRole('button', { name: 'Recargar CV' }).click();
    await expect(summary(other)).toHaveValue('Desde la primera pestaña.');
  });

  test('salir enseguida después de escribir guarda antes de cambiar de pantalla', async ({ page }) => {
    await openNewCv(page);
    const name = await page.getByRole('heading', { level: 1 }).innerText();
    await summary(page).fill('Recién escrito.');
    const nav = page.getByRole('navigation', { name: 'Principal' });
    await nav.getByRole('link', { name: 'CVs base' }).click();
    await expect(page).toHaveURL('/base-cvs');

    await page.getByRole('main').getByRole('listitem').filter({ hasText: name }).getByRole('link').click();
    await expect(summary(page)).toHaveValue('Recién escrito.');

    await summary(page).fill('Escrito al volver.');
    await expect(status(page, 'Guardado')).toBeVisible();
    await nav.getByRole('link', { name: 'Ofertas' }).click();
    await expect(page).toHaveURL('/job-postings');
    await page.goBack();
    await expect(summary(page)).toHaveValue('Escrito al volver.');
  });

  test.describe('sin conexión para guardar', () => {
    test.use({ expectedErrors: /ERR_CONNECTION_REFUSED|Failed to fetch/ });

    test('dice qué pasó, conserva lo escrito y guarda al reintentar', async ({ page }) => {
      await openNewCv(page);
      const restore = await cutSaves(page);
      await summary(page).fill('No se pierde.');

      await expect(status(page, 'Sin guardar. No se pudo conectar con Apply Lane.')).toBeVisible();
      await expect(summary(page)).toHaveValue('No se pierde.');
      await expect(paper(page)).toContainText('No se pierde.');
      await expectScreenOk(page);

      await restore();
      await page.getByRole('button', { name: 'Reintentar' }).click();
      await expect(status(page, 'Guardado')).toBeVisible();
      await page.reload();
      await expect(summary(page)).toHaveValue('No se pierde.');
    });

    test('se guarda solo cuando vuelve la conexión', async ({ page }) => {
      await openNewCv(page);
      const restore = await cutSaves(page);
      await summary(page).fill('Vuelve solo.');
      await expect(status(page, 'Sin guardar.')).toBeVisible();

      await restore();
      await expect(status(page, 'Guardado')).toBeVisible({ timeout: 15_000 });
    });

    test('si la vista previa se cae avisa, conserva el último papel y se recupera sola', async ({ page }) => {
      await openNewCv(page);
      await summary(page).fill('Primero.');
      await expect(paper(page)).toContainText('Primero.');
      await page.route('/cv-preview', (route) => route.abort('connectionrefused'));

      await summary(page).fill('Segundo.');
      await expect(status(page, 'La vista previa no muestra tus últimos cambios.')).toBeVisible();
      await expect(paper(page)).toContainText('Primero.');
      await expect(status(page, 'Guardado')).toBeVisible();
      await expectScreenOk(page);

      await page.unroute('/cv-preview');
      await expect(paper(page)).toContainText('Segundo.');
      await expect(status(page, 'La vista previa no muestra tus últimos cambios.')).toBeHidden();
    });

    test('avisa antes de salir por un link, con «Atrás» y al cerrar la pestaña', async ({ page }) => {
      await openNewCv(page);
      const editor = page.url();
      await cutSaves(page);
      await summary(page).fill('Sin guardar todavía.');
      await expect(status(page, 'Sin guardar.')).toBeVisible();
      const dialog = page.getByRole('dialog', { name: 'Hay cambios sin guardar' });
      const link = page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Ofertas' });

      await link.click();
      await expect(dialog.getByRole('button', { name: 'Seguir editando' })).toBeFocused();
      await expectScreenOk(page);
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();

      await page.evaluate(() => window.history.back());
      await expect(dialog).toBeVisible();
      await dialog.getByRole('button', { name: 'Seguir editando' }).click();
      expect(page.url()).toBe(editor);
      await expect(summary(page)).toHaveValue('Sin guardar todavía.');

      const closing = page.waitForEvent('dialog');
      await page.close({ runBeforeUnload: true });
      const warning = await closing;
      expect(warning.type()).toBe('beforeunload');
      await warning.dismiss();

      await link.click();
      await dialog.getByRole('button', { name: 'Salir sin guardar' }).click();
      await expect(page).toHaveURL('/job-postings');
    });
  });
});
