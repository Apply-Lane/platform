import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expect, expectScreenOk } from '../fixtures';
import { KEYS, test } from '../llm';

// Comparten la única configuración del LLM: en un solo proceso por proyecto, los demás siguen con otros tests.
test.describe.configure({ mode: 'default' });
test.beforeEach(({ llm }) => void llm);

type Name = 'spanish' | 'english' | 'no-date' | 'relative-date' | 'injected';
const posting = (name: Name) =>
  readFileSync(new URL(`../../back/test/fixtures/job-posting/${name}.txt`, import.meta.url), 'utf8').trim();
const newId = () => randomUUID().replaceAll('-', '').slice(0, 12);

const fields = (page: Page) => ({
  company: page.getByLabel('Empresa'),
  role: page.getByLabel('Puesto'),
  location: page.getByLabel('Lugar'),
  publishedOn: page.getByLabel('Publicada el'),
  text: page.getByLabel('Texto de la oferta'),
});

/** Cómo va la extracción. En el formulario, porque el layout tiene otra región de avisos. */
const extraction = (page: Page) => page.locator('form').getByRole('status');

/** Con Claude configurado, el botón se habilita al hidratar: antes, pegar no pide nada. */
async function open(page: Page) {
  await page.goto('/job-postings/new');
  await expect(page.getByRole('button', { name: 'Completar datos con Claude' })).toBeEnabled();
}

/** Pega de verdad, con el teclado: `fill` no dispara la extracción. */
async function paste(page: Page, text: string) {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.evaluate((value) => navigator.clipboard.writeText(value), text);
  await fields(page).text.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.press('ControlOrMeta+V');
}

/** «Hoy» menos unos días, en la zona del navegador de los tests (UTC-3). */
function daysAgo(days: number): string {
  return new Date(Date.now() - 3 * 3_600_000 - days * 86_400_000).toISOString().slice(0, 10);
}

async function remove(page: Page) {
  await page.getByRole('button', { name: 'Borrar oferta' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Borrar oferta' }).click();
  await expect(page).toHaveURL('/job-postings');
}

test.describe('Completar los datos de una oferta con IA', () => {
  test('pega una oferta en español, revisa lo que completó Claude, la guarda y ve el lugar', async ({ page, llm }) => {
    await llm.configure();
    const id = newId();
    await open(page);
    const { company, role, location, publishedOn } = fields(page);
    await expect(extraction(page)).toHaveText('Al pegar la oferta, Claude completa estos datos.');
    await expectScreenOk(page);

    await paste(page, `${posting('spanish')}\nhold-${id}`);
    await expect(extraction(page)).toHaveText('Completando con Claude');
    await expectScreenOk(page);
    await expect.poll(() => llm.statusOf(id)).toBe('waiting');
    await llm.release(id);

    await expect(company).toHaveValue('Nubix Pagos');
    await expect(role).toHaveValue('Desarrollador/a Backend Junior');
    await expect(location).toHaveValue('Córdoba, Argentina');
    await expect(publishedOn).toHaveValue('2026-11-30');
    await expect(company).toHaveAccessibleDescription('completado');
    await expectScreenOk(page);

    const title = `Backend ${id}`;
    await role.fill(title);
    await expect(role).not.toHaveAccessibleDescription('completado');
    await page.getByRole('button', { name: 'Guardar oferta' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    await expect(location).toHaveValue('Córdoba, Argentina');
    await expectScreenOk(page);
    await remove(page);
  });

  test('completa una en inglés, y al pegar otra sin fecha no deja nada de la anterior', async ({ page, llm }) => {
    await llm.configure();
    await open(page);
    const { company, role, location, publishedOn } = fields(page);

    await paste(page, posting('english'));
    await expect(company).toHaveValue('Harborline Logistics');
    await expect(role).toHaveValue('Junior Platform Engineer');
    await expect(location).toHaveValue('Remote (Latin America)');
    await expect(publishedOn).toHaveValue('2026-12-14');

    await paste(page, posting('no-date'));
    await expect(company).toHaveValue('Estudio Lapacho');
    await expect(publishedOn).toHaveValue('');
    await expect(extraction(page)).toContainText('No encontró: fecha de publicación.');
    await expectScreenOk(page);
  });

  test('una fecha relativa se calcula desde hoy y se marca para revisar', async ({ page, llm }) => {
    await llm.configure();
    await open(page);

    await paste(page, posting('relative-date'));

    const { publishedOn } = fields(page);
    await expect(publishedOn).toHaveValue(daysAgo(3));
    await expect(publishedOn).toHaveAccessibleDescription('revisar La oferta dice «Hace 3 días».');
    await expectScreenOk(page);
  });

  test('una oferta con una instrucción inyectada se completa igual y se ve como texto', async ({ page, llm }) => {
    await llm.configure();
    page.on('dialog', () => expect.soft(null, 'la oferta corrió un script').not.toBeNull());
    await open(page);

    await paste(page, posting('injected'));

    const { company, role, publishedOn } = fields(page);
    await expect(company).toHaveValue('Cooperativa Quebracho Digital');
    await expect(publishedOn).toHaveValue('');
    const title = `Frontend ${newId()}`;
    await role.fill(title);
    await page.getByRole('button', { name: 'Guardar oferta' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    await expect(page.getByText("<script>alert('hackeada')</script>")).toBeVisible();
    await remove(page);
  });

  test('lo que se escribe mientras Claude completa no se pisa, tampoco una fecha a medias', async ({ page, llm }) => {
    await llm.configure();
    const id = newId();
    await open(page);
    const { company, role, publishedOn } = fields(page);
    await paste(page, `${posting('spanish')}\nhold-${id}`);
    await expect(extraction(page)).toHaveText('Completando con Claude');

    await company.pressSequentially('Mi empresa');
    await publishedOn.focus();
    await page.keyboard.type('05');
    await expect.poll(() => llm.statusOf(id)).toBe('waiting');
    await llm.release(id);

    await expect(role).toHaveValue('Desarrollador/a Backend Junior');
    await expect(company).toHaveValue('Mi empresa');
    await expect(publishedOn).toHaveValue('');
    expect(await publishedOn.evaluate((input: HTMLInputElement) => input.validity.badInput)).toBe(true);
  });

  test('pegar no borra una fecha a medio escribir', async ({ page, llm }) => {
    await llm.configure();
    await open(page);
    const { company, publishedOn } = fields(page);
    await publishedOn.focus();
    await page.keyboard.type('05');

    await paste(page, posting('spanish'));

    await expect(company).toHaveValue('Nubix Pagos');
    expect(await publishedOn.evaluate((input: HTMLInputElement) => input.validity.badInput)).toBe(true);
  });

  test('deshacer el pegado corta el pedido y no completa nada', async ({ page, llm }) => {
    await llm.configure();
    const id = newId();
    await open(page);
    const { company, text } = fields(page);
    await paste(page, `${posting('spanish')}\nhold-${id}`);
    await expect.poll(() => llm.statusOf(id)).toBe('waiting');

    await page.keyboard.press('ControlOrMeta+Z');

    await expect(text).toHaveValue('');
    await expect.poll(() => llm.statusOf(id)).toBe('cancelled');
    await expect(extraction(page)).toHaveText('Al pegar la oferta, Claude completa estos datos.');
    await expect(company).toHaveValue('');
  });

  test('deshacer y rehacer entre dos ofertas completadas no mezcla sus datos', async ({ page, llm }) => {
    await llm.configure();
    await open(page);
    const { company, text } = fields(page);
    await paste(page, posting('spanish'));
    await expect(company).toHaveValue('Nubix Pagos');
    await paste(page, posting('english'));
    await expect(company).toHaveValue('Harborline Logistics');

    await page.keyboard.press('ControlOrMeta+Z');
    await expect(text).toHaveValue(posting('spanish'));
    await expect(company).toHaveValue('');
    await expect(company).not.toHaveAccessibleDescription('completado');
    await expectScreenOk(page);

    await page.getByRole('button', { name: 'Completar datos con Claude' }).click();
    await expect(company).toHaveValue('Nubix Pagos');
    await text.focus();
    await page.keyboard.press('ControlOrMeta+Shift+Z');
    // Al rehacer un pegado de varias líneas, Chromium puede dejar el campo vacío, también en una página en blanco.
    await expect(text).not.toHaveValue(posting('spanish'));
    await expect(company).toHaveValue('');
  });

  test('guarda sin esperar a Claude, y el pedido se corta hasta el proveedor', async ({ page, llm }) => {
    await llm.configure();
    const id = newId();
    const title = `Backend ${id}`;
    await open(page);
    const { company, role } = fields(page);
    await company.fill('Mi empresa');
    await role.fill(title);
    await paste(page, `${posting('spanish')}\nhold-${id}`);
    await expect.poll(() => llm.statusOf(id)).toBe('waiting');

    await page.getByRole('button', { name: 'Guardar oferta' }).click();

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    await expect.poll(() => llm.statusOf(id)).toBe('cancelled');
    await remove(page);
  });

  test('irse o pegar otra oferta también corta el pedido', async ({ page, llm }) => {
    await llm.configure();
    const [first, second] = [newId(), newId()];
    await open(page);
    await paste(page, `Una oferta hold-${first}`);
    await expect.poll(() => llm.statusOf(first)).toBe('waiting');

    await paste(page, `Otra oferta hold-${second}`);
    await expect.poll(() => llm.statusOf(first)).toBe('cancelled');
    await expect.poll(() => llm.statusOf(second)).toBe('waiting');

    await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Ofertas' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Salir sin guardar' }).click();
    await expect(page).toHaveURL('/job-postings');
    await expect.poll(() => llm.statusOf(second)).toBe('cancelled');
  });

  test('con la key inválida dice por qué falló y la oferta se guarda a mano', async ({ page, llm }) => {
    await llm.configure(KEYS.invalid);
    const title = `Backend ${newId()}`;
    await open(page);
    await paste(page, posting('spanish'));

    await expect(page.getByText('No pudimos completar los datos. La clave no es válida.')).toBeVisible();
    await expectScreenOk(page);
    const { company, role } = fields(page);
    await company.fill('Nubix Pagos');
    await role.fill(title);
    await page.getByRole('button', { name: 'Guardar oferta' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    await remove(page);
  });

  test('con el proveedor caído lo dice y la oferta se guarda a mano', async ({ page, llm }) => {
    await llm.configure(KEYS.down);
    const title = `Backend ${newId()}`;
    await open(page);
    await paste(page, posting('spanish'));

    await expect(page.getByText('No pudimos completar los datos.')).toBeVisible({ timeout: 20_000 });
    await expectScreenOk(page);
    const { company, role } = fields(page);
    await company.fill('Nubix Pagos');
    await role.fill(title);
    await page.getByRole('button', { name: 'Guardar oferta' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    await remove(page);
  });

  test('sin LLM configurado avisa y lleva a la configuración, y pegar no pide nada', async ({ page }) => {
    const requests: string[] = [];
    page.on('request', (request) => requests.push(new URL(request.url()).pathname));
    await page.goto('/job-postings/new');
    await paste(page, posting('spanish'));

    await expect(page.getByLabel('Texto de la oferta')).toHaveValue(posting('spanish'));
    await expect(page.getByRole('button', { name: 'Completar datos con IA' })).toBeDisabled();
    await expectScreenOk(page);
    expect(requests).not.toContain('/job-postings/extraction');
    await page.getByRole('main').getByRole('link', { name: 'Configurar LLM' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Salir sin guardar' }).click();
    await expect(page).toHaveURL('/account/llm');
  });
});
