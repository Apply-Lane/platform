import type { Page } from '@playwright/test';
import { expect, expectScreenOk } from '../fixtures';
import { KEYS, test } from '../llm';

// Comparten la única configuración del LLM: en un solo proceso por proyecto, los demás siguen con otros tests.
test.describe.configure({ mode: 'default' });
test.beforeEach(({ llm }) => void llm);

const sidebar = (page: Page) => page.getByRole('complementary');

async function check(page: Page, key: string) {
  await page.getByLabel('API key', { exact: true }).fill(key);
  await page.getByRole('button', { name: 'Probar conexión' }).click();
}

test.describe('LLM', () => {
  test('configura Claude, corrige una key inválida, la reemplaza y la borra', async ({ page }) => {
    const received: Promise<string>[] = [];
    page.on('response', (response) => received.push(response.text().catch(() => '')));

    await page.goto('/account');
    await expect(sidebar(page)).toContainText('LLM sin configurar');
    await page.getByRole('main').getByRole('link', { name: 'Configurar LLM' }).click();
    await expect(page).toHaveURL('/account/llm');
    await expect(page.getByLabel('Modelo')).toBeDisabled();
    await expectScreenOk(page);

    await check(page, KEYS.invalid);
    await expect(page.getByText('La clave no es válida. Revisá que esté completa')).toBeVisible();
    await expectScreenOk(page);

    await check(page, KEYS.valid);
    await expect(page.getByText('La conexión funciona. Elegí un modelo y guardá.')).toBeVisible();
    await page.getByLabel('Modelo').selectOption('Claude Prueba Grande');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Configuración guardada. La conexión funciona.')).toBeVisible();
    await expect(page.getByText('••••A1b2')).toBeVisible();
    await expect(page.getByLabel('API key', { exact: true })).toHaveValue('');
    await expect(sidebar(page)).toContainText(/Claude Prueba Grande\s*Probado el/);
    await expectScreenOk(page);

    await page.reload();
    await expect(page.getByText('La conexión funcionó el')).toBeVisible();
    await page.getByRole('button', { name: 'Menú de cuenta' }).click();
    await expect(page.getByRole('menu')).toContainText('Claude Prueba Grande');
    await expect(page.getByRole('menuitem', { name: 'Configurar LLM' })).toBeVisible();
    await expectScreenOk(page);
    await page.keyboard.press('Escape');

    await page.getByLabel('API key', { exact: true }).fill(KEYS.invalid);
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Configuración guardada, pero la prueba falló.')).toBeVisible();
    await expect(page.getByText('••••Z9y8')).toBeVisible();
    await expect(sidebar(page)).toContainText('Falló el');
    await expectScreenOk(page);

    await page.getByRole('button', { name: 'Borrar configuración' }).click();
    const dialog = page.getByRole('dialog', { name: '¿Borrar la configuración del LLM?' });
    await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeFocused();
    await expectScreenOk(page);
    await dialog.getByRole('button', { name: 'Borrar configuración' }).click();
    await expect(page.getByText('Configuración borrada.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Usar una API key de Claude' })).toBeFocused();
    await expect(page.getByText('LLM configurado')).toHaveCount(0);
    await expect(sidebar(page)).toContainText('LLM sin configurar');
    await expect(page.getByLabel('Modelo')).toBeDisabled();

    const bodies = (await Promise.all(received)).join('\n');
    expect(bodies).toContain('A1b2');
    for (const key of [KEYS.valid, KEYS.invalid]) expect(bodies).not.toContain(key.slice(0, -4));
  });

  test('si el proveedor no responde, muestra que está probando y después «sin conexión»', async ({ page }) => {
    await page.goto('/account/llm');
    await check(page, KEYS.slow);

    await expect(page.getByRole('button', { name: 'Probando conexión' })).toBeDisabled();
    await expect(page.getByText('Sin conexión con el proveedor.')).toBeVisible({ timeout: 15_000 });
    await expectScreenOk(page);
  });

  test('si se borra en otra pestaña mientras se guarda, no vuelve', async ({ page, llm, context }) => {
    await llm.configure();
    await page.goto('/account/llm');
    const other = await context.newPage();
    await other.goto('/account/llm');

    await page.getByLabel('API key', { exact: true }).fill(KEYS.slow);
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByRole('button', { name: 'Guardando' })).toBeDisabled();
    await other.getByRole('button', { name: 'Borrar configuración' }).click();
    await other.getByRole('dialog').getByRole('button', { name: 'Borrar configuración' }).click();
    await expect(other.getByText('Configuración borrada.')).toBeVisible();

    await expect(page.getByText('La configuración cambió mientras probábamos')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('heading', { name: 'Usar una API key de Claude' })).toBeVisible();
    await expect(page.getByLabel('API key', { exact: true })).toHaveValue('');
    await expect(sidebar(page)).toContainText('LLM sin configurar');
    await expectScreenOk(page);
  });
});
