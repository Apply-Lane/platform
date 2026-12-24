import { createServer } from 'node:net';
import type { Page } from '@playwright/test';
import { expect, expectScreenOk, test as base } from '../fixtures';

const VALID_KEY = 'sk-ant-e2e-valid-not-a-real-key-A1b2';
const INVALID_KEY = 'sk-ant-e2e-wrong-not-a-real-key-Z9y8';
const SLOW_KEY = 'sk-ant-e2e-slow-not-a-real-key-Q7w6';

const API_URL = process.env.E2E_API_URL;
const LOCK_PORT = 47_326;

/** La cuenta local tiene una sola configuración y los cuatro proyectos corren a la vez: un puerto hace de turno. */
async function takeTurn(): Promise<() => Promise<void>> {
  for (;;) {
    const server = createServer();
    const taken = await new Promise<boolean>((resolve) => {
      server.once('error', () => resolve(false));
      server.listen(LOCK_PORT, '127.0.0.1', () => resolve(true));
    });
    if (taken) return () => new Promise((resolve) => server.close(() => resolve()));
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
}

const test = base.extend<{ cleanSettings: void }>({
  cleanSettings: [
    async ({ playwright }, use) => {
      const release = await takeTurn();
      const api = await playwright.request.newContext();
      const reset = () => api.delete(`${API_URL}/api/llm/settings`);
      try {
        await reset();
        await use();
        await reset();
      } finally {
        await api.dispose();
        await release();
      }
    },
    { auto: true, timeout: 240_000 },
  ],
});

test.skip(!API_URL, 'Reemplaza la configuración del LLM: corre solo con `npm run stack`');

const sidebar = (page: Page) => page.getByRole('complementary');

async function check(page: Page, key: string) {
  await page.getByLabel('API key').fill(key);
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

    await check(page, INVALID_KEY);
    await expect(page.getByText('La clave no es válida. Revisá que esté completa')).toBeVisible();
    await expectScreenOk(page);

    await check(page, VALID_KEY);
    await expect(page.getByText('La conexión funciona. Elegí un modelo y guardá.')).toBeVisible();
    await page.getByLabel('Modelo').selectOption('Claude Prueba Grande');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Configuración guardada. La conexión funciona.')).toBeVisible();
    await expect(page.getByText('••••A1b2')).toBeVisible();
    await expect(page.getByLabel('API key')).toHaveValue('');
    await expect(sidebar(page)).toContainText(/Claude Prueba Grande\s*Probado el/);
    await expectScreenOk(page);

    await page.reload();
    await expect(page.getByText('La conexión funcionó el')).toBeVisible();
    await page.getByRole('button', { name: 'Menú de cuenta' }).click();
    await expect(page.getByRole('menu')).toContainText('Claude Prueba Grande');
    await expect(page.getByRole('menuitem', { name: 'Configurar LLM' })).toBeVisible();
    await expectScreenOk(page);
    await page.keyboard.press('Escape');

    await page.getByLabel('API key').fill(INVALID_KEY);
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
    await expect(page.getByText('LLM configurado')).toHaveCount(0);
    await expect(sidebar(page)).toContainText('LLM sin configurar');
    await expect(page.getByLabel('Modelo')).toBeDisabled();

    const bodies = (await Promise.all(received)).join('\n');
    expect(bodies).toContain('A1b2');
    for (const key of [VALID_KEY, INVALID_KEY]) expect(bodies).not.toContain(key.slice(0, -4));
  });

  test('si el proveedor no responde, muestra que está probando y después «sin conexión»', async ({ page }) => {
    await page.goto('/account/llm');
    await check(page, SLOW_KEY);

    await expect(page.getByRole('button', { name: 'Probando conexión' })).toBeDisabled();
    await expect(page.getByText('Sin conexión con el proveedor.')).toBeVisible({ timeout: 15_000 });
    await expectScreenOk(page);
  });
});
