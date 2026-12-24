import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { expect, expectScreenOk, test } from '../fixtures';

const areas = [
  { href: '/', label: 'Inicio' },
  { href: '/base-cvs', label: 'CVs base' },
  { href: '/job-postings', label: 'Ofertas' },
  { href: '/applications', label: 'Postulaciones' },
  { href: '/cv-versions', label: 'Versiones' },
  { href: '/account', label: 'Cuenta' },
];

test.describe('Shell', () => {
  test('navega por las seis áreas desde la sidebar', async ({ page }) => {
    await page.goto('/applications');
    const nav = page.getByRole('navigation', { name: 'Principal' });

    for (const area of areas) {
      await nav.getByRole('link', { name: area.label }).click();
      await expect(page).toHaveURL(area.href);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(area.label);
      await expect(nav.getByRole('link', { name: area.label })).toHaveAttribute('aria-current', 'page');
      await expectScreenOk(page);
    }
  });

  test('otro sitio no la puede abrir con su nombre ni mostrarla adentro de una página suya', async ({ request }) => {
    const foreign = await request.get('/base-cvs', { headers: { host: 'cv.example' } });
    expect(foreign.status()).toBe(403);
    expect(await foreign.text()).toBe('Apply Lane solo se abre desde esta máquina, en localhost.');

    for (const path of ['/', '/base-cvs', '/cv-preview']) {
      const response = await request.get(path);
      expect(response.headers()['content-security-policy'], path).toBe("frame-ancestors 'self'");
    }
  });

  test('al bajar, el contenido no asoma por arriba de la topbar', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 300 });
    await page.goto('/job-postings/new');
    await page.getByRole('button', { name: 'Guardar oferta' }).scrollIntoViewIfNeeded();

    const above = await page.evaluate(() => {
      const { left, right, top } = document.querySelector('header')!.getBoundingClientRect();
      return [left + 1, (left + right) / 2, right - 1].map((x) =>
        Boolean(document.elementFromPoint(x, top - 4)?.closest('header')),
      );
    });
    expect(above).toEqual([true, true, true]);
  });

  test('las opciones del menú de cuenta miden al menos 44 px', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Menú de cuenta' }).click();

    for (const option of await page.getByRole('menu').locator('[role^="menuitem"]').all()) {
      expect((await option.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    await expectScreenOk(page);
  });

  test('la pestaña tiene el símbolo de Apply Lane', async ({ page, request }) => {
    await page.goto('/');

    const icon = await page.locator('link[rel="icon"]').getAttribute('href');
    for (const path of [icon!, '/favicon.ico']) {
      expect((await request.get(path)).headers()['content-type']).toBe('image/svg+xml');
    }
  });

  test('colapsa y expande la sidebar, y lo recuerda al recargar', async ({ page }) => {
    await page.goto('/');
    const nav = page.getByRole('navigation', { name: 'Principal' });
    await expect(nav).toHaveAttribute('data-layout', 'expanded');

    await page.getByRole('button', { name: 'Colapsar navegación' }).click();
    await expect(nav).toHaveAttribute('data-layout', 'rail');
    await expect(nav.getByRole('link', { name: 'Ofertas' })).toBeVisible();
    await expectScreenOk(page);

    await page.reload();
    await expect(nav).toHaveAttribute('data-layout', 'rail');

    await page.getByRole('button', { name: 'Expandir navegación' }).click();
    await expect(nav).toHaveAttribute('data-layout', 'expanded');
    await expectScreenOk(page);
  });

  test('cambia de modo y lo conserva al recargar', async ({ page, theme }) => {
    const other = theme === 'dark' ? 'light' : 'dark';
    await page.goto('/');
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-theme', theme);

    await page
      .getByRole('button', { name: other === 'light' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro' })
      .click();
    await expect(html).toHaveAttribute('data-theme', other);
    await expectScreenOk(page);

    await page.reload();
    await expect(html).toHaveAttribute('data-theme', other);
    await expectScreenOk(page);
  });

  test('muestra la fecha de creación de la cuenta local', async ({ page }) => {
    await page.goto('/account');
    const created = page.getByText('Cuenta local creada el');
    await expect(created).toBeVisible();
    await expect(created.locator('time')).toHaveAttribute('datetime', /^\d{4}-\d{2}-\d{2}T/);
    await expect(created.locator('time')).toHaveText(/^\d{1,2} de [a-z]+ de \d{4}$/);
    await expectScreenOk(page);
  });

  test('todo se alcanza con Tab y el foco se ve', async ({ page }) => {
    const name = `Tab ${randomUUID().slice(0, 8)}`;
    await page.goto('/base-cvs/new');
    await page.getByLabel('Nombre').fill(name);
    await page.getByRole('button', { name: 'Crear CV base' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
    await page.goto('/job-postings/new');
    await page.getByLabel('Empresa').fill('Nubix Pagos');
    await page.getByLabel('Puesto').fill(name);
    await page.getByLabel('Texto de la oferta').fill('Buscamos backend.');
    await page.getByRole('button', { name: 'Guardar oferta' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);

    for (const area of areas) {
      await page.goto(area.href);
      // Con el esqueleto todavía en pantalla, recorrería la página sin la lista.
      await expect(page.locator('.skeleton')).toHaveCount(0);
      await page.addStyleTag({ content: FIRST_THREE_ONLY });
      await expectReachableByTab(page);
    }

    await page.goto('/');
    await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Ofertas' }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL('/job-postings');
  });
});

/** Las listas tienen lo que cargaron los demás tests: recorrerlas enteras tarda más cuanto más larga es la suite. */
const FIRST_THREE_ONLY = 'main :is([aria-label="CVs base"] > li, tbody > tr):nth-child(n + 4) { display: none }';

async function expectReachableByTab(page: Page) {
  const expected = await page.evaluate(() => {
    const selector = 'a[href], button, input, select, textarea, [tabindex]';
    const focusable = [...document.querySelectorAll<HTMLElement>(selector)].filter(
      (element) =>
        element.tabIndex >= 0 && !element.matches(':disabled') && element.checkVisibility({ visibilityProperty: true }),
    );
    focusable.forEach((element, index) => (element.dataset.e2eTab = String(index)));
    return focusable.map((element) => element.dataset.e2eTab!);
  });
  expect(expected.length, 'elementos interactivos en la página').toBeGreaterThan(0);

  const reached = new Set<string>();
  for (let i = 0; i < expected.length + 2; i++) {
    await page.keyboard.press('Tab');
    const focused = await page.evaluate(() => {
      const element = document.activeElement as HTMLElement | null;
      if (!element || element === document.body) return null;
      const style = getComputedStyle(element);
      const outlined = style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0;
      return {
        id: element.dataset.e2eTab ?? null,
        name: element.getAttribute('aria-label') ?? element.textContent?.trim() ?? element.tagName,
        visible: element.matches(':focus-visible') && (outlined || style.boxShadow !== 'none'),
      };
    });
    if (!focused) continue;
    expect(focused.visible, `foco visible en «${focused.name}»`).toBe(true);
    if (focused.id) reached.add(focused.id);
  }

  expect([...reached].sort(), 'elementos alcanzados con Tab').toEqual([...expected].sort());
}
