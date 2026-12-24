import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { expect, expectScreenOk, test } from '../fixtures';

const UNDO = 'ControlOrMeta+z';
const REDO = 'ControlOrMeta+Shift+z';
const undo = (page: Page) => page.getByRole('button', { name: 'Deshacer', exact: true });
const redo = (page: Page) => page.getByRole('button', { name: 'Rehacer', exact: true });
const paper = (page: Page) => page.frameLocator('iframe[title="Vista previa del CV"]').locator('main');
const saved = (page: Page) => expect(page.getByRole('status').filter({ hasText: /^Guardado$/ })).toBeVisible();
const name = (page: Page) => page.getByLabel('Nombre completo');
const summary = (page: Page) => page.getByRole('textbox', { name: 'Resumen' });
const bullet = (page: Page, number: number) => page.getByRole('textbox', { name: `Bullet ${number}`, exact: true });
const job = (page: Page, number: number) => page.getByRole('listitem', { name: `Puesto ${number}`, exact: true });
const bullets = (page: Page) =>
  page
    .getByRole('textbox', { name: /^Bullet \d+$/ })
    .evaluateAll((fields) => fields.map((field) => (field as HTMLTextAreaElement).value));

async function openNewCv(page: Page) {
  await page.goto('/base-cvs/new');
  await page.getByLabel('Nombre').fill(`Deshacer ${randomUUID().slice(0, 8)}`);
  await page.getByRole('button', { name: 'Crear CV base' }).click();
  await expect(name(page)).toBeEditable();
}

async function addJob(page: Page, role: string) {
  await page.getByRole('button', { name: 'Agregar puesto' }).click();
  await expect(job(page, 1).getByLabel('Título del puesto')).toBeFocused();
  await page.keyboard.type(role);
}

test.describe('Deshacer y rehacer en el editor', () => {
  test('con los atajos: edita, agrega y reordena bullets, y vuelve de a un paso', async ({ page }) => {
    await openNewCv(page);
    await expect(undo(page)).toBeDisabled();
    await expect(redo(page)).toBeDisabled();
    await addJob(page, 'Backend');
    await job(page, 1).getByRole('button', { name: 'Agregar bullet' }).click();
    await page.keyboard.type('Migré la facturación.');
    await page.keyboard.press('Enter');
    await expect(bullet(page, 2)).toBeFocused();
    await page.keyboard.type('Automaticé los deploys.');
    await job(page, 1).getByRole('button', { name: 'Subir bullet 2' }).click();
    await expect(paper(page).getByRole('listitem')).toHaveText(['Automaticé los deploys.', 'Migré la facturación.']);

    await page.keyboard.press(UNDO);
    await expect(paper(page).getByRole('listitem')).toHaveText(['Migré la facturación.', 'Automaticé los deploys.']);
    await page.keyboard.press(UNDO);
    await expect(bullet(page, 2)).toHaveValue('');
    await expect(bullet(page, 2)).toBeFocused();
    await page.keyboard.press(UNDO);
    expect(await bullets(page)).toEqual(['Migré la facturación.']);
    await expect(bullet(page, 1)).toBeFocused();

    await page.keyboard.press(REDO);
    await page.keyboard.press(REDO);
    expect(await bullets(page)).toEqual(['Migré la facturación.', 'Automaticé los deploys.']);
    await expect(paper(page).getByRole('listitem')).toHaveText(['Migré la facturación.', 'Automaticé los deploys.']);
    await expect(redo(page)).toBeEnabled();
    await page.keyboard.type(' Hoy.');
    await expect(redo(page)).toBeDisabled();
    await expectScreenOk(page);
  });

  test('una frase escrita de corrido es un paso, y el atajo dentro del campo no usa el deshacer del navegador', async ({
    page,
  }) => {
    await openNewCv(page);
    await name(page).click();
    await page.keyboard.type('Ana Ejemplo');
    await summary(page).click();
    await page.keyboard.type('Construyo servicios confiables.');

    await page.keyboard.press(UNDO);
    await expect(summary(page)).toHaveValue('');
    await expect(summary(page)).toBeFocused();
    await expect(name(page)).toHaveValue('Ana Ejemplo');
    await page.keyboard.press(UNDO);
    await expect(name(page)).toHaveValue('');
    await expect(name(page)).toBeFocused();
    await expect(undo(page)).toBeDisabled();

    await page.keyboard.press(REDO);
    await page.keyboard.press(REDO);
    await expect(summary(page)).toHaveValue('Construyo servicios confiables.');
    await expect(summary(page)).toBeFocused();
    await expect(redo(page)).toBeDisabled();
  });

  test('«Deshacer» del menú del navegador usa el historial del editor', async ({ page }) => {
    await openNewCv(page);
    await name(page).click();
    await page.keyboard.type('Ana');
    await summary(page).click();
    await page.keyboard.type('Backend.');

    // Lo mismo que elegirlo en el menú: la orden de editar, sin el atajo.
    const browser = await page.context().newCDPSession(page);
    await browser.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'F13', code: 'F13', commands: ['undo'] });

    await expect(summary(page)).toHaveValue('');
    await expect(name(page)).toHaveValue('Ana');
    await expect(redo(page)).toBeEnabled();
  });

  test('a mitad de una composición del teclado no deshace, y lo compuesto es un paso', async ({ page }) => {
    await openNewCv(page);
    await name(page).click();
    await page.keyboard.type('Ana ');
    const browser = await page.context().newCDPSession(page);
    const compose = (text: string) =>
      browser.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length });
    await compose('に');
    await compose('にほん');

    await page.keyboard.press(UNDO);
    await expect(name(page)).toHaveValue(/^Ana .+/);

    await browser.send('Input.insertText', { text: '日本' });
    await expect(name(page)).toHaveValue('Ana 日本');
    await page.keyboard.press(UNDO);
    await expect(name(page)).toHaveValue('');
  });

  test('recargar enseguida después de deshacer muestra lo deshecho, sin nada para deshacer', async ({ page }) => {
    await openNewCv(page);
    await name(page).fill('Ana Ejemplo');
    await saved(page);
    await summary(page).fill('Esto se deshace.');
    await saved(page);

    await undo(page).click();
    await expect(summary(page)).toHaveValue('');
    page.on('dialog', (dialog) => dialog.accept());
    await page.reload();

    await expect(name(page)).toBeEditable();
    await expect(name(page)).toHaveValue('Ana Ejemplo');
    await expect(summary(page)).toHaveValue('');
    await expect(undo(page)).toBeDisabled();
    await expect(redo(page)).toBeDisabled();
    await saved(page);
    await page.reload();
    await expect(summary(page)).toHaveValue('');
  });

  test('un puesto borrado vuelve con los botones, y la página va hasta él', async ({ page }) => {
    await openNewCv(page);
    for (const role of ['Tercero', 'Segundo', 'Primero']) await addJob(page, role);
    await job(page, 1).getByRole('button', { name: 'Agregar bullet' }).click();
    await page.keyboard.type('Un logro.');
    await page.getByRole('button', { name: 'Borrar puesto 1' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Podés volver atrás con «Deshacer»');
    await expectScreenOk(page);
    await dialog.getByRole('button', { name: 'Borrar puesto' }).click();
    await expect(page.getByLabel('Título del puesto')).toHaveCount(2);
    await page.getByRole('button', { name: 'Agregar certificación' }).scrollIntoViewIfNeeded();
    await expect(job(page, 1)).not.toBeInViewport();

    await undo(page).click();

    await expect(job(page, 1)).toBeFocused();
    await expect(job(page, 1)).toBeInViewport();
    await expect(job(page, 1).getByLabel('Título del puesto')).toHaveValue('Primero');
    await expect(job(page, 1).getByLabel('Título del puesto')).toBeInViewport();
    await expect(bullet(page, 1)).toHaveValue('Un logro.');
    await expectScreenOk(page);
    await redo(page).click();
    await expect(page.getByLabel('Título del puesto')).toHaveCount(2);
    await expect(job(page, 1)).toBeFocused();
  });

  test('una fecha a medio escribir se descarta con un atajo, sin deshacer lo anterior', async ({ page }) => {
    await openNewCv(page);
    await addJob(page, 'Backend');
    const year = job(page, 1).getByLabel('Año de inicio');
    await year.click();
    await page.keyboard.type('20');

    await page.keyboard.press(UNDO);
    await expect(year).toHaveValue('');
    await expect(year).toBeFocused();
    await expect(job(page, 1).getByLabel('Título del puesto')).toHaveValue('Backend');
    await page.keyboard.press(UNDO);
    await expect(job(page, 1).getByLabel('Título del puesto')).toHaveValue('');
  });

  test('en una ventana angosta los botones no tapan el estado del guardado', async ({ page }) => {
    await openNewCv(page);
    for (const width of [768, 390, 360]) {
      await page.setViewportSize({ width, height: 800 });
      const status = (await page
        .getByRole('status')
        .filter({ hasText: /^Guardado$/ })
        .boundingBox())!;
      const button = (await undo(page).boundingBox())!;
      const apart = button.x >= status.x + status.width || button.y >= status.y + status.height;
      expect(apart, `a ${width} px`).toBe(true);
    }
    await expectScreenOk(page);
  });

  test('en una ventana angosta, el campo al que vuelve no queda debajo de la barra', async ({ page }) => {
    await openNewCv(page);
    await page.setViewportSize({ width: 390, height: 800 });
    await addJob(page, 'Backend');
    await saved(page);
    const role = job(page, 1).getByLabel('Título del puesto');
    await role.evaluate((field) => {
      let scroller = field.parentElement!;
      while (!/auto|scroll/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement!;
      scroller.scrollTop += field.getBoundingClientRect().top - 145;
    });

    await page.keyboard.press(UNDO);

    await expect(role).toHaveValue('');
    await expect(role).toBeFocused();
    const bar = (await page.getByRole('main').locator('.glass-bar').first().boundingBox())!;
    expect((await role.boundingBox())!.y).toBeGreaterThanOrEqual(bar.y + bar.height);
  });

  test('con el foco en la vista previa el atajo también deshace, aunque se vuelva a cargar', async ({ page }) => {
    await openNewCv(page);
    await name(page).click();
    await page.keyboard.type('Ana Ejemplo');
    await summary(page).click();
    await page.keyboard.type('Backend.');
    await paper(page).getByText('Backend.').click();
    await expect(page.locator('iframe[title="Vista previa del CV"]')).toBeFocused();

    await page.keyboard.press(UNDO);
    await expect(summary(page)).toHaveValue('');
    await expect(summary(page)).toBeFocused();
    await expect(name(page)).toHaveValue('Ana Ejemplo');

    const frame = page.locator('iframe[title="Vista previa del CV"]');
    const reloaded = frame.evaluate(
      (element) => new Promise((done) => element.addEventListener('load', done, { once: true })),
    );
    await frame.evaluate((element: HTMLIFrameElement) => element.contentWindow!.location.reload());
    await reloaded;
    await paper(page).getByRole('heading', { name: 'Ana Ejemplo' }).click();
    await page.keyboard.press(UNDO);
    await expect(name(page)).toHaveValue('');
    await expect(name(page)).toBeFocused();
  });

  test('un link abre el editor con el foco en un elemento', async ({ page }) => {
    await openNewCv(page);
    for (const role of ['Segundo', 'Primero']) await addJob(page, role);
    await saved(page);
    const id = await job(page, 2).getAttribute('data-item');
    const url = page.url();

    await page.goto('/base-cvs');
    await page.goto(`${url}#${id}`);
    await expect(job(page, 2)).toBeFocused();
    await expect(job(page, 2)).toBeInViewport();

    await page.goto('/base-cvs');
    await page.goto(`${url}#experience.1.role`);
    await expect(job(page, 2).getByLabel('Título del puesto')).toBeFocused();
  });

  test.describe('sin poder guardar', () => {
    test.use({ expectedErrors: /status of 502/ });

    test('después de deshacer dice que no se guardó, y el historial sigue', async ({ page }) => {
      await openNewCv(page);
      await name(page).fill('Ana Ejemplo');
      await summary(page).fill('Backend.');
      await saved(page);
      await page.route('**/base-cvs/*/content', (route) => route.fulfill({ status: 502, body: 'Bad gateway' }));

      await undo(page).click();
      await expect(page.getByRole('status').filter({ hasText: /^Sin guardar\./ })).toBeVisible();
      await expectScreenOk(page);
      await undo(page).click();
      await expect(name(page)).toHaveValue('');
      await redo(page).click();
      await page.unroute('**/base-cvs/*/content');

      await saved(page);
      await page.reload();
      await expect(name(page)).toHaveValue('Ana Ejemplo');
      await expect(summary(page)).toHaveValue('');
    });
  });
});
