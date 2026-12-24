import { randomUUID } from 'node:crypto';
import { expect, expectScreenOk, test } from '../fixtures';

test.describe('CVs base', () => {
  test('crea un CV base, lo abre y lo encuentra en la lista después de recargar', async ({ page }) => {
    const name = `Backend ${randomUUID().slice(0, 8)}`;
    await page.goto('/cvs-base');
    await page.getByRole('banner').getByRole('link', { name: 'Nuevo CV base' }).click();
    await expect(page).toHaveURL('/cvs-base/nuevo');
    await expectScreenOk(page);

    await page.getByLabel('Nombre').fill(name);
    await page.getByLabel('Idioma del CV').selectOption('Inglés');
    await page.getByRole('button', { name: 'Crear CV base' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
    await expectScreenOk(page);

    const nav = page.getByRole('navigation', { name: 'Principal' });
    await expect(nav.getByRole('link', { name: 'CVs base' })).toContainText(/\d+ creados/);
    await nav.getByRole('link', { name: 'CVs base' }).click();
    await expect(page).toHaveURL('/cvs-base');
    await page.reload();
    const card = page.getByRole('main').getByRole('listitem').filter({ hasText: name });
    await expect(card).toContainText('Inglés');
    await expectScreenOk(page);

    await card.getByRole('link').click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
  });

  test('sin nombre lo marca en el campo y conserva el idioma', async ({ page }) => {
    await page.goto('/cvs-base/nuevo');
    await page.getByLabel('Nombre').fill('   ');
    await page.getByLabel('Idioma del CV').selectOption('Inglés');
    await page.getByRole('button', { name: 'Crear CV base' }).click();

    await expect(page.getByLabel('Nombre')).toHaveAccessibleDescription(/Completá este campo\./);
    await expect(page.getByLabel('Idioma del CV')).toHaveValue('en');
    await expectScreenOk(page);
  });

  test('un CV base que no existe lleva a «Esta página no existe»', async ({ page }) => {
    await page.goto(`/cvs-base/${randomUUID()}`);

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Esta página no existe');
  });
});
