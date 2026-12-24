import { randomUUID } from 'node:crypto';
import type { Locator, Page } from '@playwright/test';
import { expect, expectDialogGone, expectScreenOk, settleAnimations, test } from '../fixtures';

const section = (page: Page) => page.getByRole('region', { name: 'Experiencia' });
const paper = (page: Page) => page.frameLocator('iframe[title="Vista previa del CV"]').locator('main');
const saved = (page: Page) => expect(page.getByRole('status').filter({ hasText: /^Guardado$/ })).toBeVisible();
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const job = (page: Page, number: number) => page.getByRole('listitem', { name: `Puesto ${number}`, exact: true });
const bulletFields = (within: Page | Locator) => within.getByRole('textbox', { name: /^Bullet \d+$/ });
const values = (fields: Locator) =>
  fields.evaluateAll((elements) => elements.map((element) => (element as HTMLInputElement).value));
const roles = (page: Page) => values(page.getByLabel('Título del puesto'));
const handle = (item: Locator) => item.locator('[data-drag-handle]').first();

async function openNewCv(page: Page, language = 'Español') {
  await page.goto('/base-cvs/new');
  await page.getByLabel('Nombre').fill(`Experiencia ${randomUUID().slice(0, 8)}`);
  await page.getByLabel('Idioma').selectOption(language);
  await page.getByRole('button', { name: 'Crear CV base' }).click();
  await expect(page.getByLabel('Nombre completo')).toBeEditable();
}

/** Un puesto nuevo va primero. */
async function addJob(page: Page, role: string, bullets: string[] = [], year = 2024) {
  await button(page, 'Agregar puesto').click();
  await expect(job(page, 1).getByLabel('Título del puesto')).toBeFocused();
  await page.keyboard.type(role);
  await job(page, 1).getByLabel('Empresa').fill(`${role} SA`);
  await job(page, 1).getByLabel('Año de inicio').fill(String(year));
  if (bullets.length === 0) return;
  await job(page, 1).getByRole('button', { name: 'Agregar bullet' }).click();
  await page.keyboard.insertText(bullets.join('\n'));
  await expect(bulletFields(job(page, 1))).toHaveCount(bullets.length);
}

/** Al medio: en el borde de arriba la tapan las barras fijas. Con la lista quieta: si se está acomodando, se agarra otro. */
async function center(item: Locator) {
  await settleAnimations(item.page());
  await handle(item).evaluate((grip) => grip.scrollIntoView({ block: 'center' }));
}

/** Agarra la manija y la lleva, con varios movimientos, a `distance` píxeles. No suelta. */
async function drag(page: Page, item: Locator, distance: number) {
  await center(item);
  const { x, y, width, height } = (await handle(item).boundingBox())!;
  const from = { x: x + width / 2, y: y + height / 2 };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x, from.y + distance, { steps: 8 });
}

test.describe('Experiencia', () => {
  test('carga tres puestos con bullets, los reordena solo con el teclado y los encuentra igual al recargar', async ({
    page,
  }) => {
    await openNewCv(page);
    await addJob(page, 'Backend', ['Cuatro.', 'Cinco.'], 2022);
    await addJob(page, 'Soporte', [], 2023);
    await addJob(page, 'Pasantía', ['Uno.', 'Dos.', 'Tres.']);
    await job(page, 3).getByLabel('Mes de inicio').selectOption('mar');
    await job(page, 3).getByLabel('Trabajo actual').check();
    await expect(job(page, 3).getByLabel('Año de fin')).toBeDisabled();
    await expect(paper(page)).toContainText('Backend · Backend SA | mar 2022 – Actualidad');
    await expectScreenOk(page);

    await job(page, 3).getByLabel('Título del puesto').focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Shift+Tab');
    await expect(button(page, 'Bajar puesto 3')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Enter');
    await expect(button(page, 'Subir puesto 2')).toBeFocused();
    await expect(page.getByRole('status').filter({ hasText: 'Puesto en la posición 2 de 3.' })).toBeAttached();
    await page.keyboard.press('Enter');
    await expect(button(page, 'Subir puesto 1')).toBeFocused();
    await expect(button(page, 'Subir puesto 1')).toBeInViewport();
    expect(await roles(page)).toEqual(['Backend', 'Pasantía', 'Soporte']);

    await job(page, 1).getByRole('button', { name: 'Bajar bullet 1' }).press('Space');
    await expect(job(page, 1).getByRole('button', { name: 'Bajar bullet 2' })).toBeFocused();
    await saved(page);

    await page.reload();
    await expect(job(page, 1).getByLabel('Título del puesto')).toBeEditable();
    expect(await roles(page)).toEqual(['Backend', 'Pasantía', 'Soporte']);
    expect(await values(bulletFields(job(page, 1)))).toEqual(['Cinco.', 'Cuatro.']);
    await expect(paper(page).locator('.entry')).toHaveText([
      /^Backend · Backend SA \| mar 2022 – Actualidad\s*Cinco\.Cuatro\.$/,
      /^Pasantía · Pasantía SA \| 2024\s*Uno\.Dos\.Tres\.$/,
      /^Soporte · Soporte SA \| 2023$/,
    ]);
    // Lo que se desplaza es el contenido, al lado de la sidebar: la ventana no.
    expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBe(0);
  });

  test('en un CV en inglés, los meses y «actual» salen en inglés', async ({ page }) => {
    await openNewCv(page, 'Inglés');
    await addJob(page, 'Backend');
    await page.getByLabel('Mes de inicio').selectOption('Aug');
    await page.getByLabel('Trabajo actual').check();

    await expect(paper(page)).toContainText('Backend · Backend SA | Aug 2024 – Present');
    await expect(paper(page).getByRole('heading', { name: 'Work Experience' })).toBeVisible();
  });

  test('un fin anterior al inicio y lo que falta se marcan, y el resto se guarda igual', async ({ page }) => {
    await openNewCv(page);
    await addJob(page, 'Backend');
    await page.getByLabel('Año de fin').fill('2020');
    await expect(page.getByLabel('Año de fin')).toHaveAccessibleDescription('Es anterior a la fecha de inicio.');
    await expect(paper(page)).toContainText('2024 – 2020');

    await page.getByLabel('Empresa').fill('');
    await page.getByRole('textbox', { name: 'Resumen' }).fill('Se guarda.');
    await expect(page.getByLabel('Empresa')).toHaveAccessibleDescription('Falta la empresa.');
    await saved(page);
    await expectScreenOk(page);

    await page.reload();
    await expect(page.getByRole('textbox', { name: 'Resumen' })).toHaveValue('Se guarda.');
    await expect(page.getByLabel('Empresa')).toHaveAccessibleDescription('Falta la empresa.');
    await page.getByLabel('Año de fin').fill('2025');
    await expect(page.getByLabel('Año de fin')).toHaveAccessibleDescription('');
  });

  test('corregir una fecha que estaba bien no la borra del CV', async ({ page }) => {
    await openNewCv(page);
    await addJob(page, 'Backend', [], 2022);
    const year = page.getByLabel('Año de inicio');
    await page.getByLabel('Mes de inicio').selectOption('mar');
    await expect(paper(page)).toContainText('mar 2022');

    await year.press('Backspace');
    await page.getByLabel('Empresa').fill('Otra SA');
    await expect(paper(page)).toContainText('Otra SA | mar 2022');
    await expect(year).toHaveValue('202');
    await expect(year).toHaveAccessibleDescription('El año lleva cuatro números. Mientras tanto queda mar 2022.');
    await expect(page.getByRole('status').filter({ hasText: 'Falta completar una fecha' })).toBeVisible();
    await page.reload();
    await expect(year).toHaveValue('2022');
    await expect(page.getByLabel('Mes de inicio')).toHaveValue('03');

    await year.fill('0000');
    await expect(year).toHaveAccessibleDescription('El año está fuera de rango. Revisalo.');
  });

  test('el clic con el que se sale de un campo no se pierde cuando aparece su aviso', async ({ page }) => {
    await openNewCv(page);
    await addJob(page, 'Backend');
    /** En el borde de arriba, que es lo primero que deja de estar bajo el puntero. */
    const clickTop = async (target: Locator) => {
      await target.evaluate((element) => element.scrollIntoView({ block: 'center' }));
      const { x, y } = (await target.boundingBox())!;
      await page.mouse.move(x + 20, y + 8);
      await page.mouse.down();
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
      await page.mouse.up();
    };

    await page.getByLabel('Año de fin').click();
    await page.keyboard.type('20');
    await clickTop(page.locator('label', { hasText: 'Trabajo actual' }));
    await expect(page.getByLabel('Trabajo actual')).toBeChecked();

    await button(page, 'Agregar puesto').click();
    await saved(page);
    await expect(job(page, 1).getByLabel('Título del puesto')).toBeFocused();
    await clickTop(button(page, 'Subir puesto 2'));
    await expect.poll(() => roles(page)).toEqual(['Backend', '']);
    await expect(job(page, 2).getByLabel('Empresa')).toHaveAccessibleDescription('Falta la empresa.');

    // Al salir de uno nuevo agregando otro, se marca el primero y no el que se empieza a cargar.
    await button(page, 'Agregar puesto').click();
    await saved(page);
    await clickTop(button(page, 'Agregar puesto'));
    await expect(job(page, 1).getByLabel('Título del puesto')).toBeFocused();
    await expect(job(page, 2).getByLabel('Empresa')).toHaveAccessibleDescription('Falta la empresa.');
    await saved(page);
    await expect(job(page, 1).getByLabel('Empresa')).toHaveAccessibleDescription('');
  });

  test('borrar un puesto con bullets pide confirmación y no pierde el foco', async ({ page }) => {
    await openNewCv(page);
    await addJob(page, 'Soporte');
    await addJob(page, 'Backend', ['Uno.', 'Dos.']);
    const dialog = page.getByRole('dialog', { name: '¿Borrar «Backend» en Backend SA?' });

    await button(page, 'Borrar puesto 1').click();
    await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeFocused();
    await expectScreenOk(page);
    await page.keyboard.press('Escape');
    await expectDialogGone(page);
    await expect(button(page, 'Borrar puesto 1')).toBeFocused();

    await page.keyboard.press('Enter');
    await dialog.getByRole('button', { name: 'Borrar puesto' }).click();
    await expect(dialog).toBeHidden();
    await expect(job(page, 1)).toBeFocused();
    expect(await roles(page)).toEqual(['Soporte']);
    await button(page, 'Borrar puesto 1').click();
    await expect(button(page, 'Agregar puesto')).toBeFocused();
    await expect(paper(page)).not.toContainText('Experiencia');
  });

  test('agarrar un elemento mientras la lista se acomoda, y soltarlo ahí, no lo mueve', async ({ page }) => {
    await openNewCv(page);
    await addJob(page, 'Backend', ['Uno.', 'Dos.', 'Tres.']);
    const bullet = (number: number) => page.getByRole('listitem', { name: `Bullet ${number}`, exact: true });
    await center(bullet(2));
    // Más lento, para llegar a agarrarlo en el camino.
    await page.addStyleTag({ content: ':root { --dur-layout: 60s !important; }' });
    await page.getByRole('button', { name: 'Bajar bullet 1' }).click();
    await expect.poll(() => values(bulletFields(page))).toEqual(['Dos.', 'Uno.', 'Tres.']);

    const { x, y, width, height } = (await handle(bullet(1)).boundingBox())!;
    await page.mouse.move(x + width / 2, y + height / 2);
    await page.mouse.down();
    await expect(page.locator('[data-dragging]')).toHaveCount(1);
    await page.mouse.up();

    await expect(bullet(1)).toBeFocused();
    expect(await values(bulletFields(page))).toEqual(['Dos.', 'Uno.', 'Tres.']);
  });

  test('arrastra bullets y puestos con el mouse; Escape cancela', async ({ page }) => {
    await openNewCv(page);
    await addJob(page, 'Soporte');
    await addJob(page, 'Backend', ['Uno.', 'Dos.', 'Tres.']);
    const bullet = (number: number) => page.getByRole('listitem', { name: `Bullet ${number}`, exact: true });

    await drag(page, bullet(1), 400);
    await page.mouse.up();
    await expect.poll(() => values(bulletFields(page))).toEqual(['Dos.', 'Tres.', 'Uno.']);
    await expect(bullet(3)).toBeFocused();

    await drag(page, bullet(3), -400);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    expect(await values(bulletFields(page))).toEqual(['Dos.', 'Tres.', 'Uno.']);
    await expect.poll(() => bullet(3).evaluate((item) => getComputedStyle(item).transform)).toBe('none');

    // El puesto de arriba no entra en la pantalla: cerca del borde, la página se desplaza sola.
    await center(job(page, 2));
    const { y } = (await handle(job(page, 2)).boundingBox())!;
    await drag(page, job(page, 2), 150 - y);
    await expect.poll(async () => (await job(page, 1).boundingBox())!.y).toBeGreaterThan(300);
    // Se desplaza hasta el comienzo de la lista y no más, aunque no se suelte.
    let previous = NaN;
    await expect
      .poll(async () => {
        const { y: current } = (await job(page, 1).boundingBox())!;
        const moved = current - previous;
        previous = current;
        return moved;
      })
      .toBe(0);
    await page.mouse.up();
    await expect.poll(() => roles(page)).toEqual(['Soporte', 'Backend']);
    // Mientras se acomoda se ve donde se soltó, aunque después termine fuera de la pantalla.
    await settleAnimations(page);
    await expect(handle(job(page, 1))).toBeInViewport();
    await saved(page);
    await page.reload();
    await expect(page.getByLabel('Título del puesto').first()).toHaveValue('Soporte');
  });

  test.describe('con el dedo', () => {
    test.use({ hasTouch: true });

    test('arrastra un bullet sin desplazar la página', async ({ page }) => {
      await openNewCv(page);
      await addJob(page, 'Backend', ['Uno.', 'Dos.', 'Tres.']);
      const bullet = page.getByRole('listitem', { name: 'Bullet 1', exact: true });
      await center(bullet);
      const { x, y } = (await handle(bullet).boundingBox())!;
      const touch = await page.context().newCDPSession(page);
      const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', distance: number) =>
        touch.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: type === 'touchEnd' ? [] : [{ x: x + 10, y: y + 10 + distance }],
        });

      await send('touchStart', 0);
      for (let distance = 10; distance <= 90; distance += 10) await send('touchMove', distance);
      await send('touchEnd', 0);

      await expect.poll(() => values(bulletFields(page))).toEqual(['Dos.', 'Uno.', 'Tres.']);
    });
  });

  test('al reordenar solo se anima `transform`, 500 ms como mucho, y nada con movimiento reducido', async ({
    page,
  }) => {
    await openNewCv(page);
    await addJob(page, 'Backend', ['Uno.', 'Dos.', 'Tres.']);
    const move = (name: string) =>
      button(page, name).evaluate(async (element) => {
        (element as HTMLElement).click();
        await new Promise((resolve) => requestAnimationFrame(resolve));
        return [...document.querySelectorAll('li[data-item]')]
          .flatMap((item) => item.getAnimations())
          .map((animation) => [
            (animation as CSSTransition).transitionProperty,
            animation.effect!.getComputedTiming().duration,
          ]);
      });

    expect(await move('Bajar bullet 1 de puesto 1')).toEqual([
      ['transform', 500],
      ['transform', 500],
    ]);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const [, duration] of await move('Subir bullet 3 de puesto 1')) expect(duration).toBeLessThanOrEqual(1);
  });

  test('el teclado alcanza para cargar una lista entera: Enter sigue en un bullet nuevo y Backspace une', async ({
    page,
  }) => {
    await openNewCv(page);
    await addJob(page, 'Backend');
    await button(page, 'Agregar bullet a puesto 1').press('Enter');
    await page.keyboard.type('Uno.');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Dos.');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.insertText(' y medio');

    await expect.poll(() => values(bulletFields(page))).toEqual(['Uno.', 'Dos y medio.']);
    await expect(paper(page).locator('li')).toHaveText(['Uno.', 'Dos y medio.']);

    await bulletFields(page)
      .nth(1)
      .evaluate((field: HTMLTextAreaElement) => field.setSelectionRange(0, 0));
    await page.keyboard.press('Backspace');
    await page.keyboard.insertText(' ');
    await expect.poll(() => values(bulletFields(page))).toEqual(['Uno. Dos y medio.']);
    await saved(page);
  });

  test('los controles de un elemento miden 44 px y «Trabajo actual» responde al mouse', async ({ page }) => {
    await openNewCv(page);
    await addJob(page, 'Soporte');
    await addJob(page, 'Backend', ['Uno.', 'Dos.']);
    const controls = section(page).locator('[data-drag-handle], [data-icon], label:has([type="checkbox"])');
    const sizes = await controls.evaluateAll((elements) =>
      elements.map((element) => [(element as HTMLElement).offsetWidth, (element as HTMLElement).offsetHeight]),
    );
    expect(sizes).toHaveLength(18);
    for (const size of sizes) expect(Math.min(...size)).toBeGreaterThanOrEqual(44);

    const current = job(page, 1).locator('label', { hasText: 'Trabajo actual' });
    const style = (property: 'backgroundColor' | 'scale') =>
      current.evaluate((label, name) => getComputedStyle(label)[name], property);
    await page.mouse.move(0, 0);
    const idle = await style('backgroundColor');
    await current.hover();
    await expect.poll(() => style('backgroundColor')).not.toBe(idle);
    await page.mouse.down();
    await expect.poll(() => style('scale')).toBe('0.98');
    await page.mouse.up();
    await expect(current.getByRole('checkbox')).toBeChecked();
  });

  test('en un navegador sin `field-sizing`, un bullet se puede agrandar', async ({ page }) => {
    await openNewCv(page);
    await addJob(page, 'Backend', ['Uno.']);

    const fallback = await bulletFields(page).evaluate((field) => {
      const rules = (list: CSSRuleList): CSSRule[] =>
        [...list].flatMap((rule) => [rule, ...('cssRules' in rule ? rules(rule.cssRules as CSSRuleList) : [])]);
      return [...document.styleSheets]
        .flatMap((sheet) => rules(sheet.cssRules))
        .filter((rule) => rule instanceof CSSStyleRule && field.matches(rule.selectorText))
        .filter(({ parentRule }) => parentRule instanceof CSSSupportsRule && /not/.test(parentRule.conditionText))
        .map(({ cssText }) => cssText)
        .join();
    });

    expect(fallback).toContain('resize: vertical');
    expect(fallback).toContain('min-height');
  });
});
