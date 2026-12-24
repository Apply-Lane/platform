import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { expect, expectDialogGone, expectScreenOk, test } from '../fixtures';

const SPANISH = 'Buscamos una persona para el equipo de pagos.\n\nRequisitos:\n- Node y PostgreSQL\n- Inglés para leer';
const ENGLISH = 'We are looking for an engineer to join our payments team.\n<img src=x onerror="alert(1)"> <b>Node</b>';

// Todos los tests comparten la cuenta local: cada oferta lleva un nombre único y se borra al final.
const unique = (role: string) => `${role} ${randomUUID().slice(0, 8)}`;

async function load(page: Page, { role, text }: { role: string; text: string }) {
  await page.goto('/job-postings/new');
  await page.getByLabel('Empresa').fill('Nubix Pagos');
  await page.getByLabel('Puesto').fill(role);
  await page.getByLabel('Texto de la oferta').fill(text);
  await page.getByRole('button', { name: 'Guardar oferta' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(role);
}

async function remove(page: Page, role: string) {
  await page.getByRole('button', { name: 'Borrar oferta' }).click();
  const dialog = page.getByRole('dialog', { name: `¿Borrar «${role}» de Nubix Pagos?` });
  await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeFocused();
  await expectScreenOk(page);
  await dialog.getByRole('button', { name: 'Borrar oferta' }).click();
  await expect(page).toHaveURL('/job-postings');
  await expect(page.getByRole('link', { name: role })).toHaveCount(0);
}

test.describe('Ofertas', () => {
  test('carga una oferta en español, la encuentra en la lista, la corrige y la borra', async ({ page }) => {
    const role = unique('Backend junior');
    await page.goto('/job-postings');
    await page.getByRole('banner').getByRole('link', { name: 'Nueva oferta' }).click();
    await expect(page).toHaveURL('/job-postings/new');
    await expectScreenOk(page);

    await load(page, { role, text: SPANISH });
    await expect(page).toHaveTitle(`${role}, Nubix Pagos · Oferta · Apply Lane`);
    await expect(page.getByLabel('Idioma')).toHaveValue('es');
    await expect(page.getByText('Requisitos:')).toHaveText(SPANISH, { useInnerText: true });
    await expectScreenOk(page);

    const nav = page.getByRole('navigation', { name: 'Principal' });
    await expect(nav.getByRole('link', { name: 'Ofertas' })).toContainText(/\d+ guardadas/);
    await nav.getByRole('link', { name: 'Ofertas' }).click();
    const row = page.getByRole('row').filter({ hasText: role });
    await expect(row).toContainText('Sin fecha');
    await expectScreenOk(page);

    await row.getByRole('link', { name: role, exact: true }).click();
    await page.getByLabel('Publicada el').fill('2026-12-01');
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(page.getByText('Cambios guardados.')).toBeVisible();
    await expectScreenOk(page);

    await page.goto('/job-postings');
    await expect(row).toContainText('1 dic 2026');

    await row.getByRole('link', { name: role, exact: true }).click();
    await remove(page, role);
  });

  test('una oferta en inglés se detecta como tal y su HTML se ve como texto', async ({ page }) => {
    const role = unique('Backend engineer');
    await load(page, { role, text: ENGLISH });

    await expect(page.getByLabel('Idioma')).toHaveValue('en');
    await expect(page.getByText('<b>Node</b>')).toBeVisible();
    await remove(page, role);
  });

  test('una página nueva empieza arriba, aunque se venga del final de otra', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 600 });
    const scroller = page.locator('main').locator('..');
    const offset = () => scroller.evaluate((element) => element.scrollTop);
    const role = unique('Backend junior');
    for (const text of [SPANISH, `${SPANISH}\n`.repeat(60)]) {
      await page.goto('/job-postings/new');
      await page.getByLabel('Empresa').fill('Nubix Pagos');
      await page.getByLabel('Puesto').fill(role);
      await page.getByLabel('Texto de la oferta').fill(text);
      await scroller.evaluate((element) => element.scrollTo(0, element.scrollHeight));
      await expect.poll(offset).toBeGreaterThan(0);
      await page.getByRole('button', { name: 'Guardar oferta' }).click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(role);
      await expect(page.getByLabel('Idioma')).toBeEditable();
      expect(await offset()).toBe(0);
      await remove(page, role);
    }
  });

  test('marca los campos que faltan y conserva lo escrito', async ({ page }) => {
    await page.goto('/job-postings/new');
    await page.getByLabel('Texto de la oferta').fill(SPANISH);
    await page.getByRole('button', { name: 'Guardar oferta' }).click();

    await expect(page.getByLabel('Empresa')).toHaveAccessibleDescription('Completá este campo.');
    await expect(page.getByLabel('Puesto')).toHaveAccessibleDescription('Completá este campo.');
    await expect(page.getByLabel('Texto de la oferta')).toHaveValue(SPANISH);
    await expectScreenOk(page);
  });

  test('con cambios sin guardar no se analiza, y «Atrás» y recargar preguntan', async ({ page }) => {
    const role = unique('Backend junior');
    await load(page, { role, text: SPANISH });
    await page.goto('/base-cvs/new');
    await page.getByLabel('Nombre').fill(role);
    await page.getByRole('button', { name: 'Crear CV base' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(role);
    const nav = page.getByRole('navigation', { name: 'Principal' });
    await nav.getByRole('link', { name: 'Ofertas' }).click();
    await page.getByRole('link', { name: role, exact: true }).click();

    await page.getByLabel('Idioma').selectOption('en');
    await page.getByLabel('CV base').selectOption({ label: `${role} (español)` });
    await page.getByRole('button', { name: 'Analizar oferta' }).click();
    await expect(page.getByText('Guardá los cambios de la oferta antes de analizar')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Analizar oferta' })).toBeFocused();
    await expectScreenOk(page);

    await page.evaluate(() => window.history.back());
    const dialog = page.getByRole('dialog', { name: 'Hay cambios sin guardar' });
    await expect(dialog.getByRole('button', { name: 'Seguir editando' })).toBeFocused();
    await expectScreenOk(page);
    await dialog.getByRole('button', { name: 'Seguir editando' }).click();
    await expect(page.getByLabel('Idioma')).toHaveValue('en');
    await expectDialogGone(page);

    const asked = page.waitForEvent('dialog');
    const closing = page.close({ runBeforeUnload: true });
    const native = await asked;
    expect(native.type()).toBe('beforeunload');
    await native.dismiss();
    await closing;

    await page.evaluate(() => window.history.back());
    await dialog.getByRole('button', { name: 'Salir sin guardar' }).click();
    await expect(page).toHaveURL('/job-postings');
  });

  test('dos pestañas corrigen la misma oferta sin pisarse', async ({ page, context }) => {
    const role = unique('Backend junior');
    await load(page, { role, text: SPANISH });
    const other = await context.newPage();
    await other.goto(page.url());
    await other.getByLabel('Lugar').fill('Rosario');
    await other.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(other.getByText('Cambios guardados.')).toBeVisible();

    await page.getByLabel('Publicada el').fill('2026-12-01');
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(page.getByText('Cambios guardados.')).toBeVisible();
    await expect(page.getByLabel('Lugar')).toHaveValue('Rosario');

    await other.reload();
    await expect(other.getByLabel('Lugar')).toHaveValue('Rosario');
    await expect(other.getByLabel('Publicada el')).toHaveValue('2026-12-01');

    // La segunda en borrarla también termina en la lista.
    await remove(other, role);
    await remove(page, role);
  });

  test('un refresco de la página no borra una fecha a medio escribir, ni ella la que puso otra pestaña', async ({
    page,
    context,
  }) => {
    const role = unique('Backend junior');
    await load(page, { role, text: SPANISH });
    const other = await context.newPage();
    await other.goto(page.url());
    await other.getByLabel('Publicada el').fill('2026-12-01');
    await other.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(other.getByText('Cambios guardados.')).toBeVisible();

    const publishedOn = page.getByLabel('Publicada el');
    const isHalfWritten = () => publishedOn.evaluate((input: HTMLInputElement) => input.validity.badInput);
    await publishedOn.focus();
    await page.keyboard.type('24');
    expect(await isHalfWritten()).toBe(true);
    for (const place of ['Rosario', 'Mendoza']) {
      await page.getByLabel('Lugar').fill(place);
      await page.getByRole('button', { name: 'Guardar cambios' }).click();
      await expect(page.getByText('Cambios guardados.')).toBeVisible();
      expect(await isHalfWritten()).toBe(true);
    }

    await other.reload();
    await expect(other.getByLabel('Lugar')).toHaveValue('Mendoza');
    await expect(other.getByLabel('Publicada el')).toHaveValue('2026-12-01');
    await remove(other, role);
  });

  test('«Salir sin guardar» sale aunque el guardado siga sin contestar, por un link y con «Atrás»', async ({
    page,
  }) => {
    const role = unique('Backend junior');
    await load(page, { role, text: SPANISH });
    const url = page.url();
    const native: string[] = [];
    page.on('dialog', (dialog) => {
      native.push(dialog.type());
      void dialog.accept();
    });
    await page.route(url, (route) => (route.request().method() === 'POST' ? undefined : route.continue()));
    const nav = page.getByRole('navigation', { name: 'Principal' });
    const ways = [
      { leave: () => nav.getByRole('link', { name: 'CVs base' }).click(), to: '/base-cvs', title: 'CVs base' },
      { leave: () => page.evaluate(() => window.history.back()), to: '/job-postings', title: 'Ofertas' },
    ];
    for (const { leave, to, title } of ways) {
      await page.goto('/job-postings');
      await page.getByRole('link', { name: role, exact: true }).click();
      await page.getByLabel('Lugar').fill('Rosario');
      await page.getByRole('button', { name: 'Guardar cambios' }).click();
      await expect(page.getByRole('button', { name: 'Guardando cambios' })).toBeVisible();
      await leave();
      await page.getByRole('dialog').getByRole('button', { name: 'Salir sin guardar' }).click();
      await expect(page).toHaveURL(to);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    }
    expect(native).toEqual([]);

    await page.unroute(url);
    await page.goto(url);
    await remove(page, role);
  });

  test('una oferta que no existe lleva a «Esta página no existe»', async ({ page }) => {
    await page.goto(`/job-postings/${randomUUID()}`);

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Esta página no existe');
    await expect(page).toHaveTitle('No encontrado · Apply Lane');
  });
});
