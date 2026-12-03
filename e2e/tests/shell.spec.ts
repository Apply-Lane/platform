import type { Page } from '@playwright/test';
import { expect, expectScreenOk, test } from '../fixtures';

const areas = [
  { href: '/', label: 'Inicio' },
  { href: '/cvs-base', label: 'CVs base' },
  { href: '/ofertas', label: 'Ofertas' },
  { href: '/postulaciones', label: 'Postulaciones' },
  { href: '/versiones', label: 'Versiones' },
  { href: '/cuenta', label: 'Cuenta' },
];

test.describe('Shell', () => {
  test('navega por las seis áreas desde la sidebar', async ({ page }) => {
    await page.goto('/postulaciones');
    const nav = page.getByRole('navigation', { name: 'Principal' });

    for (const area of areas) {
      await nav.getByRole('link', { name: area.label }).click();
      await expect(page).toHaveURL(area.href);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(area.label);
      await expect(nav.getByRole('link', { name: area.label })).toHaveAttribute('aria-current', 'page');
      await expectScreenOk(page);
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
    await page.goto('/cuenta');
    const created = page.getByText('Cuenta local creada el');
    await expect(created).toBeVisible();
    await expect(created.locator('time')).toHaveAttribute('datetime', /^\d{4}-\d{2}-\d{2}T/);
    await expect(created.locator('time')).toHaveText(/^\d{1,2} de [a-z]+ de \d{4}$/);
    await expectScreenOk(page);
  });

  test('todo se alcanza con Tab y el foco se ve', async ({ page }) => {
    for (const area of areas) {
      await page.goto(area.href);
      await expectReachableByTab(page);
    }

    await page.goto('/');
    await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Ofertas' }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL('/ofertas');
  });
});

// Recorre la página con Tab: cada elemento interactivo recibe el foco y lo muestra con un contorno.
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
