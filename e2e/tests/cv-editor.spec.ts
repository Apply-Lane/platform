import { randomUUID } from 'node:crypto';
import type { Page, Route } from '@playwright/test';
import { expect, expectDialogGone, expectScreenOk, test } from '../fixtures';

const paper = (page: Page) => page.frameLocator('iframe[title="Vista previa del CV"]').locator('main');
const status = (page: Page, text: string | RegExp) => page.getByRole('status').filter({ hasText: text });
const summary = (page: Page) => page.getByRole('textbox', { name: 'Resumen' });

async function openNewCv(page: Page) {
  const name = `Editor ${randomUUID().slice(0, 8)}`;
  await page.goto('/base-cvs/new');
  await page.getByLabel('Nombre').fill(name);
  await page.getByRole('button', { name: 'Crear CV base' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
  await expect(page.getByLabel('Nombre completo')).toBeEditable();
}

async function onSave(page: Page, handler: (route: Route) => unknown) {
  await page.route('**/base-cvs/*/content', handler);
  return () => page.unroute('**/base-cvs/*/content');
}

const cutSaves = (page: Page) => onSave(page, (route) => route.abort('connectionrefused'));

/** El reintento automático le puede ganar al clic: ahí el botón ya no está, y también vale. */
const retry = (page: Page) =>
  page
    .getByRole('button', { name: 'Reintentar' })
    .click({ timeout: 2000 })
    .catch(() => {});

/**
 * Los botones del navegador. Todo va por CDP: un `history.back()` o un `expect` cuentan como un gesto del usuario en la
 * página, y con uno de más Chrome deja frenar también el segundo «Atrás».
 */
async function browserButtons(page: Page) {
  const browser = await page.context().newCDPSession(page);
  const holds = async (expression: string) => (await browser.send('Runtime.evaluate', { expression })).result.value;
  const go = async (steps: number) => {
    const { currentIndex, entries } = await browser.send('Page.getNavigationHistory');
    await browser.send('Page.navigateToHistoryEntry', { entryId: entries[currentIndex + steps]!.id });
  };
  return {
    forward: () => go(1),
    /** El primero se frena para preguntar y el segundo ya no se puede frenar. */
    async backTwice() {
      await go(-1);
      await expect
        .poll(() => holds(`document.querySelector('dialog[open] h2')?.textContent`))
        .toBe('Hay cambios sin guardar');
      await go(-1);
      await expect.poll(() => holds('location.pathname')).toBe('/base-cvs');
    },
  };
}

const nav = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name });

/** Llega al editor por la lista, para que haya a dónde volver con «Atrás». */
async function openFromList(page: Page) {
  await openNewCv(page);
  const name = await page.getByRole('heading', { level: 1 }).innerText();
  await page.goto('/job-postings');
  await nav(page, 'CVs base').click();
  await page.getByRole('main').getByRole('listitem').filter({ hasText: name }).getByRole('link').click();
  await expect(page.getByLabel('Nombre completo')).toBeEditable();
  return name;
}

test.describe('Editor de CV', () => {
  test.describe('con un error de varios renglones', () => {
    test.use({ expectedErrors: /ERR_CONNECTION_REFUSED/ });

    test('la barra no tapa la vista previa ni el elemento al que se llega', async ({ page }) => {
      test.skip(page.viewportSize()!.width > 1300, 'Más angosto, el mensaje ocupa más renglones.');
      await page.setViewportSize({ width: 1180, height: 720 });
      await openNewCv(page);
      for (let count = 0; count < 3; count++) await page.getByRole('button', { name: 'Agregar puesto' }).click();
      await cutSaves(page);
      await summary(page).fill('Backend.');
      await page.getByRole('button', { name: 'Exportar PDF' }).click();
      await expect(page.getByRole('main').getByRole('alert')).toContainText('No se exportó');
      const bar = page.locator('[data-editor-bar]');
      const bottom = async () => {
        const { y, height } = (await bar.boundingBox())!;
        return y + height;
      };

      await page.getByRole('button', { name: 'Agregar sección' }).scrollIntoViewIfNeeded();
      const title = page.getByRole('heading', { name: 'Vista previa' });
      expect((await title.boundingBox())!.y).toBeGreaterThanOrEqual(await bottom());

      const job = page.getByRole('listitem', { name: 'Puesto 3', exact: true });
      await job.evaluate((item) => item.scrollIntoView({ block: 'start' }));
      expect((await job.boundingBox())!.y).toBeGreaterThanOrEqual(await bottom());
    });
  });

  test('edita contacto y resumen, lo ve en el papel y lo encuentra igual al recargar', async ({ page }) => {
    await openNewCv(page);
    await expect(paper(page)).toBeEmpty();
    const empty = page.getByText('El papel está vacío. Lo que cargues aparece acá.');
    await expect(empty).toBeInViewport();
    await expectScreenOk(page);

    await page.getByLabel('Nombre completo').fill('Ana Ejemplo');
    await page.getByLabel('Título').fill('Desarrolladora backend');
    await page.getByLabel('Email').fill('ana@example.com');
    await page.getByLabel('Teléfono').fill('+54 9 11 5555-0100');
    await page.getByLabel('Ubicación').fill('Córdoba, Argentina');
    await page.getByRole('button', { name: 'Agregar link' }).click();
    await page.keyboard.type('https://github.com/ana-ejemplo');
    await expect(paper(page).getByRole('heading', { name: 'Ana Ejemplo' })).toBeVisible();
    await expect(paper(page)).toContainText('github.com/ana-ejemplo');
    await expect(paper(page)).not.toContainText('Resumen');

    await summary(page).fill('Construyo <b>servicios</b> confiables.');
    await expect(paper(page)).toContainText('Construyo <b>servicios</b> confiables.');
    await expect(status(page, 'Guardado')).toBeVisible();
    await expectScreenOk(page);

    await page.reload();
    await expect(summary(page)).toHaveValue('Construyo <b>servicios</b> confiables.');
    await expect(page.getByRole('textbox', { name: 'Link 1' })).toHaveValue('https://github.com/ana-ejemplo');
    await expect(paper(page)).toContainText('Desarrolladora backend');
  });

  test('un email y un teléfono inválidos se marcan y se guardan igual', async ({ page }) => {
    await openNewCv(page);
    await page.getByLabel('Email').fill('ana@');
    await page.getByLabel('Teléfono').fill('consultar');
    await summary(page).fill('Backend.');

    await expect(page.getByLabel('Email')).toHaveAccessibleDescription(/No parece un email/);
    await expect(page.getByLabel('Teléfono')).toHaveAccessibleDescription(/No parece un teléfono/);
    await expect(status(page, 'Guardado')).toBeVisible();
    await expectScreenOk(page);

    await page.reload();
    await expect(page.getByLabel('Email')).toHaveValue('ana@');
    await expect(page.getByLabel('Email')).toHaveAccessibleDescription(/No parece un email/);
    await expect(summary(page)).toHaveValue('Backend.');
  });

  test('el papel es blanco en los dos modos y entra completo en su columna', async ({ page }) => {
    await openNewCv(page);
    const frame = page.locator('iframe[title="Vista previa del CV"]');
    await expect(frame).toBeVisible();

    const background = await paper(page).evaluate((main) => getComputedStyle(main.ownerDocument.body).backgroundColor);
    expect(background).toBe('rgb(255, 255, 255)');
    const paperBox = (await frame.boundingBox())!;
    const column = (await page.getByRole('group', { name: 'Papel del CV' }).boundingBox())!;
    expect(paperBox.x).toBeGreaterThanOrEqual(column.x);
    expect(paperBox.x + paperBox.width).toBeLessThanOrEqual(column.x + column.width);
    expect(paperBox.width).toBeGreaterThan(column.width * 0.9);
  });

  test('un link del papel no se puede seguir con el teclado', async ({ page }) => {
    await openNewCv(page);
    await page.getByRole('button', { name: 'Agregar link' }).click();
    await page.keyboard.type('example.com/a');
    await expect(paper(page)).toContainText('example.com/a');
    await expect(status(page, 'Guardado')).toBeVisible();

    await paper(page).getByText('example.com/a').click();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');

    // El fixture falla si salió un pedido a otro sitio.
    await expect(paper(page).getByRole('link')).toHaveCount(0);
    await expect(paper(page)).toContainText('example.com/a');
  });

  test('mientras carga, el esqueleto ocupa el lugar del editor', async ({ page }) => {
    await openNewCv(page);
    const name = await page.getByRole('heading', { level: 1 }).innerText();
    const boxes = () =>
      page.evaluate(() => {
        const main = document.querySelector('main')!;
        const [toolbar] = main.querySelectorAll('.glass-bar');
        const [contact, summary] = main.querySelectorAll('.card');
        const fields = [...contact!.querySelectorAll('.grid > *')].map((field) => field.lastElementChild!);
        const paper = main.querySelector('iframe')?.parentElement ?? main.querySelector('.h-\\[680px\\]')!;
        const place = (element: Element) => {
          const { x, y, width } = element.getBoundingClientRect();
          return [x, y, width].map((value) => Math.round(value / 4));
        };
        return {
          toolbar: place(toolbar!),
          contact: place(contact!),
          fields: contact!.querySelectorAll('.grid > *').length,
          firstField: place(fields[0]!.previousElementSibling ?? fields[0]!).slice(0, 1),
          summary: place(summary!),
          paper: place(paper).slice(0, 1),
        };
      });

    // El esqueleto llega con la precarga del link: sin ella, el clic espera sin mostrar nada.
    await page.goto('/base-cvs', { waitUntil: 'networkidle' });
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route('**/base-cvs/*', async (route) => {
      if (!route.request().headers()['next-router-prefetch']) await held;
      await route.fallback();
    });
    await page.getByRole('main').getByRole('listitem').filter({ hasText: name }).getByRole('link').click();
    await expect(page.getByRole('status', { name: 'Cargando el CV' })).toBeVisible();
    const skeleton = await boxes();

    release();
    await expect(page.getByLabel('Nombre completo')).toBeEditable();
    expect(skeleton).toEqual(await boxes());
  });

  test('un CV largo muestra dónde empieza cada página', async ({ page }) => {
    await openNewCv(page);
    await summary(page).fill(Array.from({ length: 130 }, (_, index) => `Línea ${index + 1}`).join('\n'));

    await expect(page.getByText('3 páginas')).toBeVisible();
    await expect(page.getByText('Pág. 3')).toBeAttached();
    await page.getByRole('group', { name: 'Papel del CV' }).focus();
    await page.keyboard.press('End');
    await expect(page.getByText('Pág. 3')).toBeInViewport();
    await expectScreenOk(page);
  });

  test('el mismo CV en dos pestañas no se pisa: la segunda avisa y se puede recargar', async ({ page, context }) => {
    await openNewCv(page);
    const other = await context.newPage();
    await other.goto(page.url());
    await expect(summary(other)).toBeEditable();
    await summary(page).fill('Desde la primera pestaña.');
    await expect(status(page, 'Guardado')).toBeVisible();

    await summary(other).fill('Desde la segunda pestaña.');
    await expect(status(other, 'Este CV cambió en otra pestaña')).toBeVisible();
    await expect(summary(other)).toHaveValue('Desde la segunda pestaña.');
    await expectScreenOk(other);

    await other.getByRole('button', { name: 'Recargar CV' }).click();
    await expect(summary(other)).toHaveValue('Desde la primera pestaña.');
  });

  test('salir enseguida después de escribir guarda antes de cambiar de pantalla', async ({ page }) => {
    await openNewCv(page);
    const name = await page.getByRole('heading', { level: 1 }).innerText();
    await summary(page).fill('Recién escrito.');
    await nav(page, 'CVs base').click();
    await expect(page).toHaveURL('/base-cvs');

    await page.getByRole('main').getByRole('listitem').filter({ hasText: name }).getByRole('link').click();
    await expect(summary(page)).toHaveValue('Recién escrito.');

    await summary(page).fill('Escrito al volver.');
    await expect(status(page, 'Guardado')).toBeVisible();
    await nav(page, 'Ofertas').click();
    await expect(page).toHaveURL('/job-postings');
    await page.goBack();
    await expect(summary(page)).toHaveValue('Escrito al volver.');
  });

  test('al salir con «Atrás» y volver enseguida se retoma lo escrito, sin un conflicto falso', async ({ page }) => {
    await openFromList(page);
    const { backTwice, forward } = await browserButtons(page);
    await onSave(page, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.continue();
    });
    await summary(page).pressSequentially('Texto');
    await backTwice();
    await forward();
    await expect(summary(page)).toHaveValue('Texto');
    await expect(status(page, 'Guardado')).toBeVisible();
    await summary(page).fill('Texto nuevo');
    await expect(status(page, 'Guardando')).toBeVisible();
    await expect(status(page, 'Guardado')).toBeVisible();
  });

  test('recargar antes de que se guarde no pierde lo último que se escribió', async ({ page }) => {
    await openNewCv(page);
    page.on('dialog', (dialog) => dialog.accept());
    await summary(page).pressSequentially('Recién escrito');
    await page.reload();

    await expect(summary(page)).toHaveValue('Recién escrito');
    await expect(status(page, 'Guardado')).toBeVisible();
    await page.reload();
    await expect(summary(page)).toHaveValue('Recién escrito');
  });

  test('«Salir sin guardar» no pierde lo que ya estaba guardado, aunque se recargue enseguida', async ({ page }) => {
    await openNewCv(page);
    page.on('dialog', (dialog) => dialog.accept());
    await summary(page).fill('Original');
    await expect(status(page, 'Guardado')).toBeVisible();
    // Entra en el back, pero la respuesta tarda más que lo que el usuario espera.
    let arrived = () => {};
    const entered = new Promise<void>((resolve) => (arrived = resolve));
    const restore = await onSave(page, async (route) => {
      const response = await route.fetch();
      arrived();
      await new Promise((resolve) => setTimeout(resolve, 3000));
      await route.fulfill({ response }).catch(() => {});
    });
    await summary(page).fill('Sin querer');
    await entered;
    await nav(page, 'Ofertas').click();
    await page.getByRole('button', { name: 'Salir sin guardar' }).click();
    await expect(page).toHaveURL('/job-postings');
    await restore();
    const editor = page.waitForResponse((response) => response.request().method() === 'PUT' && response.ok());
    await page.reload();
    await editor;

    await page.goBack();
    await expect(summary(page)).toHaveValue('Original');
    await expect(status(page, 'Guardado')).toBeVisible();
    await page.reload();
    await expect(summary(page)).toHaveValue('Original');
  });

  test('un texto gigante no traba el guardado de lo que se escribe después', async ({ page }) => {
    await openNewCv(page);
    await page.route('/cv-preview', (route) => route.fulfill({ json: { html: '<main></main>' } }));
    const paste = (length: number) =>
      page.locator('textarea').evaluate((field: HTMLTextAreaElement, size) => {
        // Dibujar un texto así tarda más que todo el resto del test.
        field.style.display = size ? 'none' : '';
        const value = size ? 'x'.repeat(size) : 'Texto corto';
        Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(field, value);
        field.dispatchEvent(new Event('input', { bubbles: true }));
      }, length);
    await paste(6 * 1024 * 1024);
    await expect(status(page, 'El contenido es demasiado grande')).toBeVisible();

    await paste(0);
    await expect(status(page, 'Guardado')).toBeVisible();
    await page.reload();
    await expect(summary(page)).toHaveValue('Texto corto');
  });

  test.describe('cuando el guardado se rechaza', () => {
    test.use({ expectedErrors: /status of 4\d\d|ERR_FAILED/ });

    test('un texto demasiado largo dice qué corregir, también en la vista previa', async ({ page }) => {
      await openNewCv(page);
      await summary(page).fill('Bien.');
      await expect(paper(page)).toContainText('Bien.');
      await summary(page).fill('a'.repeat(2001));

      await expect(summary(page)).toHaveAccessibleDescription(/Es demasiado largo/);
      await expect(status(page, 'hay un texto demasiado largo. Acortá el campo marcado.')).toBeVisible();
      await expect(paper(page)).toContainText('Bien.');
      await expectScreenOk(page);

      await summary(page).fill('Corto.');
      await expect(paper(page)).toContainText('Corto.');
      await expect(status(page, 'Guardado')).toBeVisible();
    });

    test('después de «Salir sin guardar», lo que se escribe mientras carga la otra pantalla se guarda', async ({
      page,
    }) => {
      let release = () => {};
      const held = new Promise<void>((resolve) => (release = resolve));
      await openNewCv(page);
      const name = await page.getByRole('heading', { level: 1 }).innerText();
      await page.route('**/job-postings?*', async (route) => {
        if (route.request().headers()['next-router-prefetch']) return route.abort();
        await held;
        await route.fallback();
      });
      await page.reload();
      await expect(summary(page)).toBeEditable();
      await summary(page).fill('a'.repeat(2001));
      await expect(status(page, 'Sin guardar.')).toBeVisible();
      await nav(page, 'Ofertas').click();
      await page.getByRole('button', { name: 'Salir sin guardar' }).click();
      await expect(summary(page)).toHaveValue('');

      await summary(page).pressSequentially('Lo acorté');
      await expect(status(page, 'Guardando')).toBeVisible();
      release();
      await expect(page).toHaveURL('/job-postings');

      await page.goto('/base-cvs');
      await page.getByRole('main').getByRole('listitem').filter({ hasText: name }).getByRole('link').click();
      await expect(summary(page)).toHaveValue('Lo acorté');
    });
  });

  test.describe('sin conexión para guardar', () => {
    test.use({ expectedErrors: /ERR_CONNECTION_REFUSED|Failed to fetch/ });

    test('dice qué pasó, conserva lo escrito y guarda al reintentar', async ({ page }) => {
      await openNewCv(page);
      const restore = await cutSaves(page);
      await summary(page).fill('No se pierde.');

      await expect(status(page, 'Sin guardar. No se pudo conectar con Apply Lane.')).toBeVisible();
      await expect(summary(page)).toHaveValue('No se pierde.');
      await expect(paper(page)).toContainText('No se pierde.');
      await expectScreenOk(page);

      await restore();
      await retry(page);
      await expect(status(page, 'Guardado')).toBeVisible();
      await page.reload();
      await expect(summary(page)).toHaveValue('No se pierde.');
    });

    test('se guarda solo cuando vuelve la conexión', async ({ page }) => {
      await openNewCv(page);
      const restore = await cutSaves(page);
      await summary(page).fill('Vuelve solo.');
      await expect(status(page, 'Sin guardar.')).toBeVisible();

      await restore();
      await expect(status(page, 'Guardado')).toBeVisible({ timeout: 15_000 });
    });

    test('con «Atrás» dos veces no pierde lo escrito: avisa en la otra pantalla y lo guarda desde ahí', async ({
      page,
    }) => {
      const name = await openFromList(page);
      const { backTwice, forward } = await browserButtons(page);
      const restore = await cutSaves(page);
      await summary(page).pressSequentially('Importante');
      await expect(status(page, 'Sin guardar.')).toBeVisible();

      await backTwice();
      const notice = page.getByRole('main').getByText(`Hay cambios sin guardar en «${name}».`);
      await expect(notice).toBeVisible();
      await expectScreenOk(page);

      await forward();
      await expect(summary(page)).toHaveValue('Importante');
      await backTwice();
      await expect(notice).toBeVisible();

      await restore();
      await retry(page);
      await expect(notice).toBeHidden();
      await nav(page, 'CVs base').click();
      await page.getByRole('main').getByRole('listitem').filter({ hasText: name }).getByRole('link').click();
      await expect(summary(page)).toHaveValue('Importante');
      await page.reload();
      await expect(summary(page)).toHaveValue('Importante');
    });

    test('después de recargar otra pantalla sigue avisando, pregunta al cerrar y lo guarda desde ahí', async ({
      page,
    }) => {
      const name = await openFromList(page);
      const { backTwice } = await browserButtons(page);
      const restore = await cutSaves(page);
      await summary(page).pressSequentially('Importante');
      await expect(status(page, 'Sin guardar.')).toBeVisible();
      await backTwice();
      const notice = page.getByRole('main').getByText(`Hay cambios sin guardar en «${name}».`);
      await expect(notice).toBeVisible();

      const reloading = page.waitForEvent('dialog');
      const reloaded = page.reload();
      await (await reloading).accept();
      await reloaded;
      await expect(notice).toBeVisible();

      const closing = page.waitForEvent('dialog');
      await page.close({ runBeforeUnload: true });
      await (await closing).dismiss();

      await restore();
      await retry(page);
      await expect(notice).toBeHidden();
      await page.getByRole('main').getByRole('listitem').filter({ hasText: name }).getByRole('link').click();
      await expect(summary(page)).toHaveValue('Importante');
    });

    test('si la vista previa se cae avisa, conserva el último papel y se recupera sola', async ({ page }) => {
      await openNewCv(page);
      await summary(page).fill('Primero.');
      await expect(paper(page)).toContainText('Primero.');
      await page.route('/cv-preview', (route) => route.abort('connectionrefused'));

      await summary(page).fill('Segundo.');
      await expect(status(page, 'La vista previa no muestra tus últimos cambios.')).toBeVisible();
      await expect(paper(page)).toContainText('Primero.');
      await expect(status(page, 'Guardado')).toBeVisible();
      await expectScreenOk(page);

      await page.unroute('/cv-preview');
      await expect(paper(page)).toContainText('Segundo.');
      await expect(status(page, 'La vista previa no muestra tus últimos cambios.')).toBeHidden();
    });

    test('avisa antes de salir por un link, con «Atrás» y al cerrar la pestaña', async ({ page }) => {
      await openNewCv(page);
      const editor = page.url();
      await cutSaves(page);
      await summary(page).fill('Sin guardar todavía.');
      await expect(status(page, 'Sin guardar.')).toBeVisible();
      const dialog = page.getByRole('dialog', { name: 'Hay cambios sin guardar' });
      const link = page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Ofertas' });

      await link.click();
      await expect(dialog.getByRole('button', { name: 'Seguir editando' })).toBeFocused();
      await expectScreenOk(page);
      await page.keyboard.press('Escape');
      await expectDialogGone(page);

      await page.evaluate(() => window.history.back());
      await expect(dialog).toBeVisible();
      await dialog.getByRole('button', { name: 'Seguir editando' }).click();
      await expectDialogGone(page);
      expect(page.url()).toBe(editor);
      await expect(summary(page)).toHaveValue('Sin guardar todavía.');

      const closing = page.waitForEvent('dialog');
      await page.close({ runBeforeUnload: true });
      const warning = await closing;
      expect(warning.type()).toBe('beforeunload');
      await warning.dismiss();

      await link.click();
      await dialog.getByRole('button', { name: 'Salir sin guardar' }).click();
      await expect(page).toHaveURL('/job-postings');
    });
  });
});
