import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { expect, expectDialogGone, expectScreenOk, test } from '../fixtures';

const unique = (name: string) => `${name} ${randomUUID().slice(0, 8)}`;
const nav = (page: Page) => page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'CVs base' });
const cards = (page: Page) => page.getByRole('list', { name: 'CVs base' }).getByRole('listitem');
const card = (page: Page, name: string) => cards(page).filter({ has: page.getByRole('link', { name, exact: true }) });
const menu = (page: Page, name: string) => page.getByRole('button', { name: `Más acciones de «${name}»`, exact: true });
const summary = (page: Page) => page.getByRole('textbox', { name: 'Resumen' });
const paper = (page: Page) => page.frameLocator('iframe[title="Vista previa del CV"]').locator('main');
const saved = (page: Page) => expect(page.getByRole('status').filter({ hasText: /^Guardado$/ })).toBeVisible();
// La app tiene otro, vacío, que anuncia los cambios de ruta.
const alert = (page: Page) => page.getByRole('main').getByRole('alert');

/** Crea un CV base con un resumen y deja abierto su editor. */
async function createCv(page: Page, name: string, text = 'Backend con Node.') {
  await page.goto('/base-cvs/new');
  await page.getByLabel('Nombre').fill(name);
  await page.getByRole('button', { name: 'Crear CV base' }).click();
  await expect(page.getByLabel('Nombre completo')).toBeEditable();
  await summary(page).fill(text);
  await saved(page);
}

async function choose(page: Page, name: string, action: string) {
  await menu(page, name).click();
  await page.getByRole('menuitem', { name: action }).click();
  return page.getByRole('dialog');
}

/** El contador sale del mismo pedido que la lista: dicen lo mismo, haya lo que haya de otros tests. */
const expectCountToMatch = (page: Page) =>
  expect(async () => {
    const count = await cards(page).count();
    await expect(nav(page)).toHaveAccessibleName(count ? `CVs base ${count} creados` : 'CVs base', { timeout: 500 });
  }).toPass({ timeout: 5000 });

test.describe('CVs base', () => {
  test('crea un CV base, lo abre y lo encuentra en la lista después de recargar', async ({ page }) => {
    const name = `Backend ${randomUUID().slice(0, 8)}`;
    await page.goto('/base-cvs');
    await page.getByRole('banner').getByRole('link', { name: 'Nuevo CV base' }).click();
    await expect(page).toHaveURL('/base-cvs/new');
    await expectScreenOk(page);

    await page.getByLabel('Nombre').fill(name);
    await page.getByLabel('Idioma del CV').selectOption('Inglés');
    await page.getByRole('button', { name: 'Crear CV base' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
    await expectScreenOk(page);

    const nav = page.getByRole('navigation', { name: 'Principal' });
    await expect(nav.getByRole('link', { name: 'CVs base' })).toContainText(/\d+ creados/);
    await nav.getByRole('link', { name: 'CVs base' }).click();
    await expect(page).toHaveURL('/base-cvs');
    await page.reload();
    const card = page.getByRole('main').getByRole('listitem').filter({ hasText: name });
    await expect(card).toContainText('Inglés');
    await expectScreenOk(page);

    await card.getByRole('link').click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
  });

  test('sin nombre lo marca en el campo y conserva el idioma', async ({ page }) => {
    await page.goto('/base-cvs/new');
    await page.getByLabel('Nombre').fill('   ');
    await page.getByLabel('Idioma del CV').selectOption('Inglés');
    await page.getByRole('button', { name: 'Crear CV base' }).click();

    await expect(page.getByLabel('Nombre')).toHaveAccessibleDescription(/Completá este campo\./);
    await expect(page.getByLabel('Idioma del CV')).toHaveValue('en');
    await expectScreenOk(page);
  });

  test('un CV base que no existe lleva a «Esta página no existe»', async ({ page }) => {
    await page.goto(`/base-cvs/${randomUUID()}`);

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Esta página no existe');
  });

  test('duplica un CV, edita el duplicado y el original queda igual', async ({ page }) => {
    const name = unique('Original');
    const copy = `${name} (duplicado)`;
    await createCv(page, name, 'Texto del original.');
    await nav(page).click();
    await menu(page, name).click();
    await expectScreenOk(page);
    await page.getByRole('menuitem', { name: 'Duplicar' }).click();
    const dialog = page.getByRole('dialog', { name: `Duplicar «${name}»` });
    await expect(dialog.getByLabel('Nombre')).toHaveValue(copy);
    await expect(dialog.getByLabel('Nombre')).toBeFocused();
    await expectScreenOk(page);

    await dialog.getByRole('button', { name: 'Duplicar CV base' }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByRole('link', { name: copy })).toBeFocused();
    await expectCountToMatch(page);
    await expectScreenOk(page);
    await page.keyboard.press('Enter');
    await expect(summary(page)).toHaveValue('Texto del original.');
    await summary(page).fill('Texto del duplicado.');
    await saved(page);
    await nav(page).click();
    await page.getByRole('link', { name, exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
    await expect(summary(page)).toHaveValue('Texto del original.');
  });

  test('cambia el nombre y el idioma: cambian los títulos del papel, y el CV se sigue editando', async ({ page }) => {
    const name = unique('Idioma');
    const renamed = unique('Language');
    await createCv(page, name);
    await expect(paper(page).getByRole('heading', { name: 'Resumen' })).toBeVisible();
    await nav(page).click();
    const dialog = await choose(page, name, 'Cambiar nombre o idioma');
    await expectScreenOk(page);

    await dialog.getByLabel('Nombre').fill('  ');
    await dialog.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(dialog.getByLabel('Nombre')).toHaveAccessibleDescription('Completá este campo.');
    await expect(card(page, name)).toHaveCount(1);
    await expectScreenOk(page);

    await dialog.getByLabel('Nombre').fill(renamed);
    await dialog.getByLabel('Idioma del CV').selectOption('Inglés');
    await dialog.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(dialog).toBeHidden();
    await expect(card(page, renamed)).toContainText('Inglés');
    await expect(card(page, name)).toHaveCount(0);
    await expect(page.getByRole('link', { name: renamed })).toBeFocused();
    await expectCountToMatch(page);

    // «Atrás» vuelve al editor que se abrió antes del cambio.
    await page.goBack();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(renamed);
    await expect(paper(page).getByRole('heading', { name: 'Summary' })).toBeVisible();
    await summary(page).fill('Backend with Node.');
    await saved(page);
    await expectScreenOk(page);
  });

  test('al volver con «Atrás» del editor, el CV editado subió en la lista', async ({ page }) => {
    const [older, newer] = [unique('Más viejo'), unique('Más nuevo')];
    await createCv(page, older);
    await createCv(page, newer);
    await nav(page).click();
    // Otros tests también suman CVs: importa el orden entre estos dos.
    const order = async () =>
      (await cards(page).getByRole('link').allTextContents()).filter((name) => [older, newer].includes(name));
    await expect.poll(order).toEqual([newer, older]);

    await page.getByRole('link', { name: older, exact: true }).click();
    await summary(page).fill('Lo último que se editó.');
    await saved(page);
    await page.goBack();

    await expect.poll(order).toEqual([older, newer]);
  });

  test('borra un CV solo con el teclado, y el foco queda en la lista', async ({ page }) => {
    const name = unique('Para borrar');
    await createCv(page, name);
    await nav(page).click();
    await page.getByRole('link', { name }).focus();

    await page.keyboard.press('Tab');
    await expect(menu(page, name)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('menuitem', { name: 'Cambiar nombre o idioma' })).toBeFocused();
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: `¿Borrar «${name}»?` });
    await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeFocused();
    await expectScreenOk(page);
    await page.keyboard.press('Escape');
    await expectDialogGone(page);
    await expect(menu(page, name)).toBeFocused();
    await expect(card(page, name)).toHaveCount(1);

    await page.keyboard.press('Enter');
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await expect(dialog.getByRole('button', { name: 'Borrar CV base' })).toBeFocused();
    await page.keyboard.press('Enter');

    await expect(card(page, name)).toHaveCount(0);
    await expect(page.getByRole('main').locator('a:focus')).toHaveCount(1);
    await expectCountToMatch(page);
    await page.goBack();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Esta página no existe');
  });

  test('un CV borrado en otra pestaña deja copiar lo escrito y lleva a la lista', async ({ page, context }) => {
    const name = unique('Dos pestañas');
    await createCv(page, name);
    const other = await context.newPage();
    await other.goto('/base-cvs');
    await (await choose(other, name, 'Borrar')).getByRole('button', { name: 'Borrar CV base' }).click();
    await expect(card(other, name)).toHaveCount(0);

    await summary(page).fill('Lo último que escribí.');

    await expect(page.getByRole('status').filter({ hasText: 'Este CV se borró y ya no se guarda.' })).toBeVisible();
    await expect(summary(page)).toHaveValue('Lo último que escribí.');
    await expectScreenOk(page);
    await page.getByRole('button', { name: 'Exportar PDF' }).click();
    await expect(alert(page)).toHaveText('No se exportó: este CV se borró.');
    await page.getByRole('button', { name: 'Ir a CVs base' }).click();
    await expect(page).toHaveURL('/base-cvs');
    await expect(card(page, name)).toHaveCount(0);
    await expectCountToMatch(page);
    await expect(page.getByText('no se guardaron')).toHaveCount(0);
  });

  test.describe('sin conexión con el back', () => {
    test.use({ expectedErrors: /ERR_CONNECTION_REFUSED|Failed to fetch/ });

    test('un error se dice en el diálogo, la lista queda igual y se puede reintentar', async ({ page }) => {
      const name = unique('Con error');
      await createCv(page, name);
      await nav(page).click();
      await expect(card(page, name)).toHaveCount(1);
      // Las acciones son un `POST` a la misma pantalla.
      const cut = (url: URL) => url.pathname === '/base-cvs';
      await page.route(cut, (route) =>
        route.request().method() === 'POST' ? route.abort('connectionrefused') : route.continue(),
      );
      for (const [action, submit, message] of [
        ['Cambiar nombre o idioma', 'Guardar cambios', 'No se pudo conectar con Apply Lane.'],
        // Repetirlo podría dejar dos copias.
        ['Duplicar', 'Duplicar CV base', 'Puede que el CV se haya duplicado igual'],
        ['Borrar', 'Borrar CV base', 'No se pudo conectar con Apply Lane.'],
      ] as const) {
        const dialog = await choose(page, name, action);
        await dialog.getByRole('button', { name: submit }).click();
        await expect(dialog.getByRole('alert')).toContainText(message);
        await expectScreenOk(page);
        await dialog.getByRole('button', { name: 'Cancelar' }).click();
        await expectDialogGone(page);
        await expect(menu(page, name)).toBeFocused();
        await expect(card(page, name)).toHaveCount(1);
      }

      await page.unroute(cut);
      await (await choose(page, name, 'Borrar')).getByRole('button', { name: 'Borrar CV base' }).click();
      await expect(card(page, name)).toHaveCount(0);
    });

    test('borrar un CV con cambios sin guardar se lleva el aviso y no los manda más', async ({ page }) => {
      const name = unique('Sin guardar');
      await createCv(page, name);
      await page.route('**/base-cvs/*/content', (route) => route.abort('connectionrefused'));
      await summary(page).fill('Esto no se guarda.');
      await expect(page.getByRole('status').filter({ hasText: /^Sin guardar\./ })).toBeVisible();
      await nav(page).click();
      await page.getByRole('button', { name: 'Salir sin guardar' }).click();
      await expect(page).toHaveURL('/base-cvs');
      await (await choose(page, name, 'Borrar')).getByRole('button', { name: 'Borrar CV base' }).click();
      await expect(card(page, name)).toHaveCount(0);
      await page.unroute('**/base-cvs/*/content');

      await page.reload();
      await expect(page.getByText(`«${name}»`)).toHaveCount(0);
      expect(await page.evaluate(() => Object.keys(sessionStorage))).toEqual([]);
    });
  });

  test('Tab cierra el menú y sigue en la tarjeta siguiente', async ({ page }) => {
    const [first, second] = [unique('Primero'), unique('Segundo')];
    await createCv(page, second);
    await createCv(page, first);
    await nav(page).click();
    await menu(page, first).click();
    await expect(page.getByRole('menuitem').first()).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(page.getByRole('menu')).toHaveCount(0);
    // Otro test puede haber sumado un CV en el medio: alcanza con que sea un link de la lista.
    await expect(cards(page).locator('a:focus')).toHaveCount(1);

    await menu(page, first).click();
    await page.keyboard.press('Shift+Tab');
    await expect(page.getByRole('menu')).toHaveCount(0);
    await expect(page.getByRole('link', { name: first })).toBeFocused();
  });

  test('renombrar desde una lista vieja no revierte el idioma que cambió otra pestaña', async ({ page, context }) => {
    const name = unique('Lista vieja');
    await createCv(page, name);
    await nav(page).click();
    await expect(card(page, name)).toContainText('Español');
    const other = await context.newPage();
    await other.goto('/base-cvs');
    const translate = await choose(other, name, 'Cambiar nombre o idioma');
    await translate.getByLabel('Idioma del CV').selectOption('Inglés');
    await translate.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(translate).toBeHidden();

    const rename = await choose(page, name, 'Cambiar nombre o idioma');
    await rename.getByLabel('Nombre').fill(`${name} senior`);
    await rename.getByRole('button', { name: 'Guardar cambios' }).click();

    await expect(card(page, `${name} senior`)).toContainText('Inglés');
  });

  test.describe('con el back colgado', () => {
    // Los pedidos que siguen colgados al terminar se cortan con la página.
    test.use({ expectedErrors: /ERR_FAILED|ERR_ABORTED|Failed to fetch/ });
    const isAction = (url: URL) => url.pathname === '/base-cvs';

    test('cancelar un duplicado que espera al guardado y borrar ese CV no congela la app', async ({ page }) => {
      const name = unique('Guardado colgado');
      await createCv(page, name);
      await page.route('**/base-cvs/*/content', () => {});
      await summary(page).fill('Esto tarda en guardarse.');
      await nav(page).click();
      await page.getByRole('button', { name: 'Salir sin guardar' }).click();
      const duplicate = await choose(page, name, 'Duplicar');
      await duplicate.getByRole('button', { name: 'Duplicar CV base' }).click();
      await expect(duplicate.getByRole('button', { name: 'Guardando el CV' })).toBeDisabled();
      await expectScreenOk(page);
      await page.keyboard.press('Escape');
      await expectDialogGone(page);

      await (await choose(page, name, 'Borrar')).getByRole('button', { name: 'Borrar CV base' }).click();

      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(card(page, name)).toHaveCount(0);
      await expect(card(page, `${name} (duplicado)`)).toHaveCount(0);
      await page.getByRole('link', { name: 'Ofertas' }).click();
      await expect(page).toHaveURL('/job-postings');
    });

    test('con el pedido enviado no se cancela; si no contesta, vence y se puede seguir', async ({ page }) => {
      const name = unique('Pedido colgado');
      await createCv(page, name);
      await nav(page).click();
      await expect(card(page, name)).toHaveCount(1);
      await page.clock.install();
      await page.route(isAction, (route) => (route.request().method() === 'POST' ? undefined : route.continue()));
      const dialog = await choose(page, name, 'Borrar');
      await dialog.getByRole('button', { name: 'Borrar CV base' }).click();

      await expect(dialog.getByRole('button', { name: 'Borrando CV base' })).toBeDisabled();
      await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
      await expectScreenOk(page);
      for (let presses = 0; presses < 3; presses++) await page.keyboard.press('Escape');
      await expect(dialog).toBeVisible();

      await page.clock.fastForward(30_000);
      await expect(dialog.getByRole('alert')).toContainText('Apply Lane tardó demasiado en responder.');
      await expectScreenOk(page);
      await expect(dialog.getByRole('button')).toHaveText(['Cancelar', 'Recargar la página']);
      await dialog.getByRole('button', { name: 'Cancelar' }).click();
      await expect(menu(page, name)).toBeFocused();
      await page.getByRole('link', { name: 'Ofertas' }).click();
      await expect(page).toHaveURL('/job-postings');
    });

    test('un idioma nuevo que llega con el CV ya abierto no pierde lo que se escribe', async ({ page }) => {
      const name = unique('Idioma tarde');
      await createCv(page, name);
      await nav(page).click();
      await expect(card(page, name)).toHaveCount(1);
      await page.clock.install();
      let answer = () => Promise.resolve();
      await page.route(isAction, (route) => {
        if (route.request().method() !== 'POST') return route.continue();
        answer = () => route.continue();
      });
      const dialog = await choose(page, name, 'Cambiar nombre o idioma');
      await dialog.getByLabel('Idioma del CV').selectOption('Inglés');
      await dialog.getByRole('button', { name: 'Guardar cambios' }).click();
      await expect(dialog.getByRole('button', { name: 'Guardando cambios' })).toBeDisabled();
      await page.clock.fastForward(30_000);
      await dialog.getByRole('button', { name: 'Cancelar' }).click();
      await page.getByRole('link', { name, exact: true }).click();
      await expect(summary(page)).toBeEditable();

      const answered = page.waitForResponse(
        (response) => response.request().method() === 'POST' && isAction(new URL(response.url())),
      );
      await answer();
      await (await answered).finished();
      await summary(page).fill('Escrito después.');

      await expect(page.getByRole('status').filter({ hasText: 'Este CV cambió en otra pestaña' })).toBeVisible();
      await expect(summary(page)).toHaveValue('Escrito después.');
      expect(await page.evaluate(() => Object.keys(sessionStorage))).toHaveLength(1);
      await page.getByRole('button', { name: 'Recargar CV' }).click();
      await expect(paper(page).getByRole('heading', { name: 'Summary' })).toBeVisible();
      await summary(page).fill('Escrito en inglés.');
      await saved(page);
    });

    test('un pedido vencido se puede dejar atrás recargando la página', async ({ page }) => {
      const name = unique('Recargar');
      await createCv(page, name);
      await nav(page).click();
      await expect(card(page, name)).toHaveCount(1);
      await page.clock.install();
      await page.route(isAction, (route) => (route.request().method() === 'POST' ? undefined : route.continue()));
      const dialog = await choose(page, name, 'Duplicar');
      await dialog.getByRole('button', { name: 'Duplicar CV base' }).click();
      await expect(dialog.getByRole('button', { name: 'Duplicando CV base' })).toBeDisabled();
      await page.clock.fastForward(30_000);

      await dialog.getByRole('button', { name: 'Recargar la página' }).click();

      await expect(dialog).toHaveCount(0);
      await expect(card(page, name)).toHaveCount(1);
    });
  });
});
