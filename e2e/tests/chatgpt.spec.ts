import type { Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, expectScreenOk } from '../fixtures';
import { KEYS, OPENAI_URL, test } from '../llm';

test.describe.configure({ mode: 'default' });
test.beforeEach(({ llm }) => void llm);
test.use({ allowedOrigin: OPENAI_URL });

const POSTING = readFileSync(
  fileURLToPath(new URL('../../back/test/fixtures/job-posting/spanish.txt', import.meta.url)),
  'utf8',
);

const sidebar = (page: Page) => page.getByRole('complementary');
const saved = (page: Page) => page.getByRole('region', { name: 'LLM configurado' });
const planModel = (page: Page) => page.getByRole('combobox', { name: 'Modelo de ChatGPT' });

type Choice = 'Entrar y compartir el plan' | 'Entrar sin compartir el plan' | 'Entrar con otra cuenta' | 'Cancelar';

/** Sale a la página de ChatGPT, elige y vuelve. */
async function enter(page: Page, button = 'Continuar con ChatGPT', choice: Choice = 'Entrar y compartir el plan') {
  await page.getByRole('button', { name: button }).click();
  await expect(page.getByRole('heading', { name: 'ChatGPT de prueba' })).toBeVisible();
  await page.getByRole('link', { name: choice }).click();
  await expectBack(page);
}

/** Se vuelve siempre a `localhost`, aunque OpenAI vuelva a `127.0.0.1`. */
const expectBack = (page: Page) =>
  expect(page).toHaveURL(({ hostname, pathname, search }) => hostname + pathname + search === 'localhost/account/llm');

async function connect(page: Page) {
  await page.goto('/account/llm');
  await enter(page);
  await planModel(page).selectOption('GPT Prueba Grande');
  await page.getByRole('button', { name: 'Guardar modelo' }).click();
  await expect(page.getByText('Modelo guardado. La conexión funciona.')).toBeVisible();
}

async function paste(page: Page) {
  await page.goto('/job-postings/new');
  await page.getByLabel('Texto de la oferta').fill(POSTING);
  await page.getByRole('button', { name: 'Completar datos con ChatGPT' }).click();
}

/** Desde la oferta, en otra pestaña: la oferta sigue sin guardar. */
async function openFix(page: Page, link: string): Promise<Page> {
  const [tab] = await Promise.all([page.waitForEvent('popup'), page.getByRole('link', { name: link }).click()]);
  await expect(tab).toHaveURL(/\/account\/llm$/);
  return tab;
}

test.describe('ChatGPT', () => {
  test('entra, elige un modelo de su plan, completa una oferta y se desconecta', async ({ page, llm }) => {
    const urls: string[] = [];
    const received: Promise<string>[] = [];
    page.on('request', (request) => urls.push(request.url()));
    page.on('response', (response) => {
      if (!response.url().startsWith(OPENAI_URL)) received.push(response.text().catch(() => ''));
    });

    await page.goto('/account/llm');
    await expectScreenOk(page);
    await enter(page);
    await expect(page.getByText('ChatGPT quedó conectado. Elegí un modelo y guardalo.')).toBeFocused();
    await expect(sidebar(page)).toContainText('LLM sin configurar');
    // Puede venir elegido el de otra corrida: el modelo se recuerda aunque se desconecte.
    await expect(planModel(page).getByRole('option', { name: 'GPT Prueba' })).toHaveText([
      'GPT Prueba Grande',
      'GPT Prueba Chico',
    ]);
    await expectScreenOk(page);

    // Con «Atrás» no se vuelve a la URL que traía el código, y al recargar el aviso ya no es noticia.
    await page.goBack();
    await expect(page.getByRole('heading', { name: 'ChatGPT de prueba' })).toBeVisible();
    await page.goForward();
    await expectBack(page);
    await page.reload();
    await expect(planModel(page)).toBeEnabled();
    await expect(page.getByText('ChatGPT quedó conectado.')).toHaveCount(0);

    await planModel(page).selectOption('GPT Prueba Grande');
    await page.getByRole('button', { name: 'Guardar modelo' }).click();
    await expect(page.getByText('Modelo guardado. La conexión funciona.')).toBeVisible();
    await expect(saved(page)).toContainText('ChatGPT · GPT Prueba Grande');
    await expect(sidebar(page)).toContainText(/ChatGPT · GPT Prueba Grande\s*Probado el/);
    await expect(page.getByRole('region', { name: 'Qué se le envía a ChatGPT' })).toBeVisible();
    await expectScreenOk(page);

    await paste(page);
    await expect(page.getByText(/ChatGPT completó: /)).toBeVisible();
    await expect(page.getByLabel('Empresa')).not.toHaveValue('');
    await expectScreenOk(page);

    await page.goto('/account/llm');
    await page.getByRole('button', { name: 'Desconectar ChatGPT' }).click();
    const dialog = page.getByRole('dialog', { name: '¿Desconectar ChatGPT?' });
    await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeFocused();
    await expectScreenOk(page);
    await dialog.getByRole('button', { name: 'Desconectar ChatGPT' }).click();
    await expect(page.getByText('Desconectaste ChatGPT de esta máquina.')).toBeFocused();
    await expect(sidebar(page)).toContainText('LLM sin configurar');
    await expect(page.getByRole('button', { name: 'Usar otra cuenta de ChatGPT' })).toBeVisible();
    expect(await llm.openAi('sessions')).toBe(0);
    await expectScreenOk(page);

    const bodies = (await Promise.all(received)).join('\n');
    expect(bodies).toContain('GPT Prueba Grande');
    expect(bodies).not.toMatch(/e2e-(access|refresh|code)-|code_verifier/);
    expect(urls.filter((url) => url.includes('e2e-code-'))).toHaveLength(1);
    expect(urls.join('\n')).not.toMatch(/e2e-(access|refresh)-/);
  });

  test('si no se termina de entrar, lo dice y no queda nada conectado', async ({ page }) => {
    await page.goto('/account/llm');

    await enter(page, 'Continuar con ChatGPT', 'Cancelar');
    await expect(page.getByText(/el inicio de sesión se canceló/)).toBeFocused();
    await expectScreenOk(page);

    await enter(page, 'Continuar con ChatGPT', 'Entrar sin compartir el plan');
    await expect(page.getByText(/sin darle permiso a Apply Lane/)).toBeFocused();
    await expectScreenOk(page);
    await expect(sidebar(page)).toContainText('LLM sin configurar');

    // OpenAI vuelve a preguntar solo si se le pide: sin eso, reintentar daba siempre lo mismo.
    await enter(page);
    await expect(planModel(page)).toBeEnabled();
  });

  test('empieza en `localhost`, OpenAI vuelve a `127.0.0.1` y sigue en `localhost`', async ({ page, baseURL }) => {
    const callbacks: string[] = [];
    page.on('request', (request) => {
      const { hostname, pathname } = new URL(request.url());
      if (pathname === '/auth/chatgpt/callback') callbacks.push(hostname);
    });
    await page.goto(baseURL!.replace('127.0.0.1', 'localhost') + '/account/llm');

    await enter(page);

    expect(callbacks).toEqual(['127.0.0.1']);
    await expect(page.getByText(/^ChatGPT quedó conectado\./)).toBeFocused();
    await planModel(page).selectOption('GPT Prueba Grande');
    await page.getByRole('button', { name: 'Guardar modelo' }).click();
    await expect(page.getByText('Modelo guardado. La conexión funciona.')).toBeVisible();
  });

  test('mientras se entra en otra pestaña, espera; al cancelar, lo que llega tarde no conecta', async ({
    page,
    context,
  }) => {
    await page.goto('/account/llm');
    await page.getByRole('button', { name: 'Continuar con ChatGPT' }).click();
    await expect(page.getByRole('heading', { name: 'ChatGPT de prueba' })).toBeVisible();

    const other = await context.newPage();
    await other.goto('/account/llm');
    await expect(other.getByText(/Esperando que termines de entrar/)).toBeVisible();
    await expectScreenOk(other);
    await other.getByRole('button', { name: 'Cancelar' }).click();
    await expect(other.getByRole('button', { name: 'Continuar con ChatGPT' })).toBeVisible();

    await page.getByRole('link', { name: 'Entrar y compartir el plan' }).click();
    await expect(page.getByText(/Ese inicio de sesión ya no sirve/)).toBeFocused();
    await expect(planModel(page)).toHaveCount(0);

    await page.getByRole('button', { name: 'Continuar con ChatGPT' }).click();
    await expect(page.getByRole('heading', { name: 'ChatGPT de prueba' })).toBeVisible();
    await other.reload();
    await expect(other.getByText(/Esperando que termines de entrar/)).toBeVisible();
    await page.getByRole('link', { name: 'Entrar y compartir el plan' }).click();
    await expect(planModel(page)).toBeEnabled();
    await other.bringToFront();
    await expect(planModel(other)).toBeEnabled();
    await expect(other.getByText(/^ChatGPT quedó conectado\./)).toBeFocused();
  });

  test('cambia entre Claude y ChatGPT sin perder el que anda hasta guardar el otro', async ({ page, llm }) => {
    await llm.configure();
    await page.goto('/account/llm');

    await enter(page, 'Continuar con ChatGPT', 'Cancelar');
    await expect(saved(page)).toContainText('Claude Prueba Grande');
    await enter(page);
    await expect(page.getByText(/Hasta entonces sigue con Claude/)).toBeVisible();
    await expect(sidebar(page)).toContainText('Claude Prueba Grande');
    await expectScreenOk(page);

    await planModel(page).selectOption('GPT Prueba Chico');
    await page.getByRole('button', { name: 'Guardar modelo' }).click();
    await expect(saved(page)).toContainText('ChatGPT · GPT Prueba Chico');
    await expect(page.getByText('••••A1b2')).toHaveCount(0);

    const form = page.getByRole('form', { name: 'Usar una API key de Claude' });
    await form.getByLabel('API key', { exact: true }).fill(KEYS.valid);
    await form.getByRole('button', { name: 'Probar conexión' }).click();
    await form.getByLabel('Modelo', { exact: true }).selectOption('Claude Prueba Grande');
    await form.getByRole('button', { name: 'Guardar' }).click();
    await expect(saved(page)).toContainText('••••A1b2');
    await expect(planModel(page)).toHaveCount(0);
    expect(await llm.openAi('sessions')).toBe(0);
    await expectScreenOk(page);
  });

  test('con la sesión vencida pide volver a conectar, y el modelo elegido sigue', async ({ page, llm }) => {
    await connect(page);
    await llm.openAi('expire');

    await paste(page);
    await expect(page.getByText(/No pudimos completar los datos\. Tu sesión de ChatGPT venció/)).toBeVisible();
    await expectScreenOk(page);
    const account = await openFix(page, 'Volver a conectar ChatGPT');

    await expect(saved(account)).toContainText('Tu sesión de ChatGPT venció.');
    await expectScreenOk(account);
    await enter(account, 'Volver a conectar ChatGPT', 'Entrar con otra cuenta');
    await expect(account.getByText(/una cuenta de ChatGPT distinta/)).toBeFocused();
    await expectScreenOk(account);

    await enter(account, 'Volver a conectar ChatGPT');
    await expect(account.getByText('ChatGPT quedó conectado.')).toBeFocused();
    await expect(saved(account)).toContainText('GPT Prueba Grande');
    await expect(saved(account)).toContainText('La conexión funcionó el');
    await account.close();

    // La oferta quedó como estaba, y el botón anda sin recargar.
    await expect(page.getByLabel('Texto de la oferta')).toHaveValue(POSTING);
    await page.getByRole('button', { name: 'Completar datos con ChatGPT' }).click();
    await expect(page.getByText(/ChatGPT completó: /)).toBeVisible();
  });

  test('si la sesión se venció antes de elegir un modelo, al guardar lo dice', async ({ page, llm }) => {
    await page.goto('/account/llm');
    await enter(page);
    await planModel(page).selectOption('GPT Prueba Grande');
    await llm.openAi('expire');

    await page.getByRole('button', { name: 'Guardar modelo' }).click();

    await expect(page.getByText(/Se cortó la conexión con ChatGPT/)).toBeFocused();
    await expect(page.getByText(/quedó conectado/)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Continuar con ChatGPT' })).toBeVisible();
    await expectScreenOk(page);
  });

  test('si el plan llegó a su límite o no sirve, dice qué hacer donde se usa y en Cuenta', async ({ page, llm }) => {
    await connect(page);

    await llm.openAi('mode?mode=quota');
    await paste(page);
    await expect(page.getByText(/Llegaste al límite de uso de tu plan/)).toBeVisible();
    await expect(page.getByRole('link', { name: 'Administrar uso en ChatGPT' })).toHaveAttribute(
      'href',
      'https://chatgpt.com/settings/usage',
    );
    await expectScreenOk(page);
    await page.goto('/account/llm');
    await expect(saved(page)).toContainText('Llegaste al límite de uso de tu plan');
    const planForm = page.getByRole('form', { name: 'Cambiar el modelo' });
    await planForm.getByRole('button', { name: 'Probar conexión' }).click();
    await expect(planForm.getByRole('alert')).toContainText('Llegaste al límite de uso de tu plan');
    await expect(page.getByText('La conexión funciona.')).toHaveCount(0);
    await expectScreenOk(page);

    await llm.openAi('mode?mode=ineligible');
    await paste(page);
    await expect(page.getByText(/no se puede usar en Apply Lane/)).toBeVisible();
    const account = await openFix(page, 'Cambiar la conexión');
    await expect(saved(account)).toContainText('no se puede usar en Apply Lane');
    await expectScreenOk(account);
    await account.close();

    await llm.openAi('mode?mode=ok');
    await paste(page);
    await expect(page.getByText(/ChatGPT completó: /)).toBeVisible();
    await page.goto('/account/llm');
    await expect(saved(page)).toContainText('La conexión funcionó el');
  });
});
