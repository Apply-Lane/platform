import { randomUUID } from 'node:crypto';
import type { BrowserContext, Page } from '@playwright/test';
import { analyze, createCv, createJobPosting, GAP_AND_OPEN_JOB, job, removeJobPosting } from '../analysis';
import { expect, expectScreenOk, test } from '../fixtures';

const SPANISH = 'Buscamos una persona para el equipo de pagos, con Node y PostgreSQL.';

const CURRENT_SINCE_2019 = { start: '2019-01', end: null, current: true };

// Todos los tests comparten la cuenta local: cada CV y cada oferta llevan un nombre único.
const unique = (name: string) => `${name} ${randomUUID().slice(0, 8)}`;
const row = (page: Page, title: string) =>
  page.getByRole('listitem').filter({ has: page.getByRole('heading', { level: 4, name: title }) });

async function deleteInAnotherTab(context: BrowserContext, cvName: string) {
  const other = await context.newPage();
  await other.goto('/base-cvs');
  await other.getByRole('button', { name: `Más acciones de «${cvName}»`, exact: true }).click();
  await other.getByRole('menuitem', { name: 'Borrar' }).click();
  await other.getByRole('dialog').getByRole('button', { name: 'Borrar CV base' }).click();
  await expect(other.getByRole('link', { name: cvName, exact: true })).toHaveCount(0);
  await other.close();
}

test.describe('Análisis', () => {
  test('analiza una oferta, va de un hallazgo al editor, corrige el CV y vuelve a analizar', async ({ page }) => {
    const [cvName, role] = [unique('Backend'), unique('Backend junior')];
    const cv = await createCv(page, cvName, GAP_AND_OPEN_JOB);
    await createJobPosting(page, role, SPANISH);
    await expectScreenOk(page);

    await page.goto('/job-postings');
    await expectScreenOk(page);
    await page.getByRole('link', { name: `Analizar ${role}` }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(role);
    await analyze(page, cvName, role);

    await expect(row(page, 'Brechas de más de 6 meses')).toContainText(
      '8 meses sin un puesto, de mayo de 2024 a diciembre de 2024.',
    );
    await expect(row(page, 'Años de experiencia')).toContainText('Al menos 1 año');
    await expect(page.getByText(/^Oferta de Nubix Pagos, comparada con el CV base/)).toBeVisible();
    const jobs = row(page, 'Datos de cada puesto');
    await expect(jobs).toContainText('Falta la fecha de fin.');
    await expectScreenOk(page);
    const analysisUrl = page.url();

    await jobs
      .getByRole('link', { name: 'Experiencia: Desarrolladora backend · Almendra Software, fecha de fin' })
      .click();
    await expect(page).toHaveURL(`${cv.url}#experience.0.dates.end`);
    await expect(page.getByRole('listitem', { name: 'Puesto 1' }).getByLabel('Mes de fin')).toBeFocused();

    // Se corrige la fecha y se borra el otro puesto.
    const [open] = GAP_AND_OPEN_JOB;
    await page.goto('/base-cvs');
    await cv.save([{ ...open!, dates: { ...open!.dates, end: '2026-06' } }]);
    await page.goto(analysisUrl);
    await expect(page.getByRole('heading', { name: 'El CV cambió después de este análisis' })).toBeVisible();
    await expect(row(page, 'Brechas de más de 6 meses')).toContainText('Tester · Pampa Cloud. Ya no está en el CV.');
    await expectScreenOk(page);

    await page.getByRole('button', { name: 'Volver a analizar' }).click();
    await expect(page).not.toHaveURL(analysisUrl);
    await expect(page.getByRole('status').filter({ hasText: 'Análisis actualizado.' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
    await expect(row(page, 'Datos de cada puesto')).toContainText('Todos tienen título, empresa y fechas');
    await expect(page.getByRole('heading', { name: 'El CV cambió después de este análisis' })).toHaveCount(0);

    // El resultado es igual al de recién: también se nota que terminó.
    const repeatedUrl = page.url();
    await page.getByRole('button', { name: 'Volver a analizar' }).click();
    await expect(page).not.toHaveURL(repeatedUrl);
    await expect(page.getByRole('status').filter({ hasText: 'Análisis actualizado.' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
    await expectScreenOk(page);

    await page.goto('/job-postings');
    await expect(page.getByRole('link', { name: `Ver análisis de ${role}` })).toBeVisible();
    await expectScreenOk(page);
    await page.getByRole('link', { name: role, exact: true }).click();
    const saved = page.getByRole('list', { name: 'Análisis guardados' });
    await expect(saved.getByRole('link', { name: cvName })).toHaveCount(3);
    await expectScreenOk(page);
    await saved.getByRole('link', { name: cvName }).last().click();
    await expect(page).toHaveURL(analysisUrl);

    await page.getByRole('link', { name: 'Ver oferta' }).click();
    await removeJobPosting(page, role);
  });

  test('una brecha que quizás cubre un puesto sin fechas lleva a completar las de ese puesto', async ({ page }) => {
    const [cvName, role] = [unique('Backend con dudas'), unique('Backend semi senior')];
    const cv = await createCv(page, cvName, [
      { ...job('Desarrolladora backend', 'Almendra Software', '2019-01', null), dates: CURRENT_SINCE_2019 },
      job('Analista', 'Kiosco Digital', null, null),
      job('Tester', 'Pampa Cloud', '2015-01', '2016-12'),
    ]);
    await createJobPosting(page, role, SPANISH);
    await analyze(page, cvName, role);

    const gaps = row(page, 'Brechas de más de 6 meses');
    await expect(gaps).toContainText('Quizás haya una brecha, de enero de 2017 a diciembre de 2018.');
    const analysisUrl = page.url();
    await gaps.getByRole('link', { name: 'Revisar la fecha de inicio de Analista · Kiosco Digital' }).click();
    await expect(page).toHaveURL(`${cv.url}#experience.1.dates.start`);
    await expect(page.getByRole('listitem', { name: 'Puesto 2' }).getByLabel('Mes de inicio')).toBeFocused();

    await page.goto(analysisUrl);
    await page.getByRole('link', { name: 'Ver oferta' }).click();
    await removeJobPosting(page, role);
  });

  test('al volver con «Atrás» avisa que el CV cambió, y cada link sigue llevando a su puesto', async ({ page }) => {
    const [cvName, role] = [unique('Con tres puestos'), unique('Backend de vuelta')];
    await createCv(page, cvName, [
      job('Primera', 'Almendra Software', '2025-01', null),
      job('Segunda', 'Kiosco Digital', '2024-01', null),
      job('Tercera', 'Pampa Cloud', '2023-01', '2023-12'),
    ]);
    await createJobPosting(page, role, SPANISH);
    await analyze(page, cvName, role);
    const jobs = row(page, 'Datos de cada puesto');
    await jobs.getByRole('link', { name: 'Experiencia: Primera · Almendra Software, fecha de fin' }).click();
    await page.getByRole('button', { name: 'Borrar puesto 1', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: /^Guardado$/ })).toBeVisible();

    await page.goBack();
    await expect(page.getByRole('heading', { name: 'El CV cambió después de este análisis' })).toBeVisible();
    await expect(jobs).toContainText('Primera · Almendra Software. Ya no está en el CV.');
    await jobs.getByRole('link', { name: 'Experiencia: Segunda · Kiosco Digital, fecha de fin' }).click();
    const first = page.getByRole('listitem', { name: 'Puesto 1', exact: true });
    await expect(first).toBeFocused();
    await expect(first.getByLabel('Empresa')).toHaveValue('Kiosco Digital');

    await page.goBack();
    await page.getByRole('link', { name: 'Ver oferta' }).click();
    await removeJobPosting(page, role);
  });

  test('al volver a la oferta con «Atrás», el CV recién editado encabeza la lista para analizar', async ({ page }) => {
    const [older, newer, role] = [unique('Editado al final'), unique('Editado antes'), unique('Backend de vuelta')];
    const cv = await createCv(page, older, []);
    await createCv(page, newer, []);
    await createJobPosting(page, role, SPANISH);
    const names = async () =>
      (await page.getByLabel('CV base').locator('option').allTextContents()).filter(
        (name) => name.startsWith(older) || name.startsWith(newer),
      );
    expect(await names()).toEqual([`${newer} (español)`, `${older} (español)`]);

    await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'CVs base' }).click();
    await page.locator(`main a[href="${cv.url}"]`).click();
    await page.getByLabel('Nombre completo').fill('Ana Ejemplo Editada');
    await expect(page.getByRole('status').filter({ hasText: /^Guardado$/ })).toBeVisible();
    // De un salto, como con el menú del botón «Atrás»: pasando por la lista de CVs, la que refresca es ella.
    await page.evaluate(() => window.history.go(-2));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(role);
    await expect.poll(names).toEqual([`${older} (español)`, `${newer} (español)`]);
    await removeJobPosting(page, role);
  });

  test('«Atrás» deja la página donde estaba, con el aviso de que el CV cambió a la vista', async ({ page }) => {
    const [cvName, role] = [unique('Para volver'), unique('Backend de vuelta')];
    await createCv(page, cvName, [
      job('Primera', 'Almendra Software', '2025-01', null),
      job('Segunda', 'Kiosco Digital', '2023-01', '2023-12'),
    ]);
    await createJobPosting(page, role, SPANISH);
    await analyze(page, cvName, role);
    // Lo que se desplaza no es la ventana sino lo que está al lado de la sidebar.
    const scroller = page.locator('main').locator('..');
    const offset = () => scroller.evaluate((element) => element.scrollTop);
    const field = page.getByRole('link', { name: 'Experiencia: Primera · Almendra Software, fecha de fin' });
    // Con un clic de Playwright, la página se desplazaría para llegar al link.
    const openField = async () => {
      await field.evaluate((link) => (link as HTMLElement).click());
      // El campo o, si el CV cambió después del análisis, el puesto.
      await expect(
        page.getByRole('listitem', { name: 'Puesto 1', exact: true }).and(page.locator(':focus, :focus-within')),
      ).toBeVisible();
      await expect.poll(offset).toBeGreaterThan(400);
    };

    await openField();
    await page.getByLabel('Empresa').first().fill('Almendra SA');
    await expect(page.getByRole('status').filter({ hasText: /^Guardado$/ })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('heading', { name: 'El CV cambió después de este análisis' })).toBeInViewport();
    expect(await offset()).toBe(0);

    // En el mismo instante: el aviso de que la página se movió llega recién con el cuadro siguiente.
    await field.evaluate((link) => {
      link.closest('main')!.parentElement!.scrollTo(0, 150);
      (link as HTMLElement).click();
    });
    await expect.poll(offset).toBeGreaterThan(400);
    await page.goBack();
    await expect(field).toBeAttached();
    await expect.poll(offset).toBe(150);

    await page.getByRole('link', { name: 'Ver oferta' }).click();
    await removeJobPosting(page, role);
  });

  test('«Atrás» a un editor abierto desde un hallazgo lo deja donde estaba; recargar vuelve al campo', async ({
    page,
  }) => {
    const [cvName, role] = [unique('Con hallazgos'), unique('Backend con hallazgos')];
    const cv = await createCv(page, cvName, GAP_AND_OPEN_JOB);
    await createJobPosting(page, role, SPANISH);
    await analyze(page, cvName, role);
    await page
      .getByRole('link', { name: 'Experiencia: Desarrolladora backend · Almendra Software, fecha de fin' })
      .click();
    const field = page.getByRole('listitem', { name: 'Puesto 1' }).getByLabel('Mes de fin');
    await expect(field).toBeFocused();

    const scroller = page.locator('main').locator('..');
    const offset = () => scroller.evaluate((element) => element.scrollTop);
    await scroller.evaluate((element) => element.scrollTo(0, 120));
    await expect.poll(offset).toBe(120);
    await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Ofertas' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ofertas');
    await page.goBack();
    await expect(page).toHaveURL(`${cv.url}#experience.0.dates.end`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(cvName);
    await expect(page.getByLabel('Nombre completo')).toBeEditable();
    await expect.poll(offset).toBe(120);
    await expect(field).not.toBeFocused();

    await page.reload();
    await expect(field).toBeFocused();
    await page.goto('/job-postings');
    await page.getByRole('link', { name: role, exact: true }).click();
    await removeJobPosting(page, role);
  });

  test.describe('con algo del CV sin guardar', () => {
    test.use({ expectedErrors: /ERR_CONNECTION_REFUSED|Failed to fetch|status of 404/ });

    /** Edita el CV con el guardado frenado y sale del editor. Devuelve cómo dejarlo seguir. */
    async function leaveUnsaved(page: Page, cv: string) {
      let release = () => {};
      const released = new Promise<void>((resolve) => (release = resolve));
      await page.route('**/base-cvs/*/content', async (route) => {
        await released;
        await route.continue();
      });
      await page.goto(cv);
      await page.getByRole('textbox', { name: 'Resumen' }).fill('Algo que todavía no se guardó.');
      await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Ofertas' }).click();
      await page.getByRole('button', { name: 'Salir sin guardar' }).click();
      return release;
    }

    test('si volver a analizar lo guarda y después falla, dice por qué y deja reintentar', async ({ page }) => {
      const [cvName, role] = [unique('Sin guardar'), unique('Backend que falla')];
      const cv = await createCv(page, cvName, []);
      await createJobPosting(page, role, SPANISH);
      await analyze(page, cvName, role);
      const release = await leaveUnsaved(page, cv.url);
      await page.getByRole('link', { name: role, exact: true }).click();
      await page.getByRole('list', { name: 'Análisis guardados' }).getByRole('link').click();

      let fail = () => {};
      const failed = new Promise<void>((resolve) => (fail = resolve));
      const isAnalysis = (url: URL) => url.pathname.includes('/analyses/');
      await page.route(isAnalysis, async (route) => {
        if (route.request().method() !== 'POST') return route.continue();
        await failed;
        await route.abort('connectionrefused');
      });
      await page.getByRole('button', { name: 'Volver a analizar' }).click();
      release();
      const outdated = page.getByRole('heading', { name: 'El CV cambió después de este análisis' });
      fail();
      await expect(outdated).toBeVisible();
      await expect(page.locator('main').getByRole('alert')).toBeVisible();
      await expectScreenOk(page);

      await page.unroute(isAnalysis);
      await page.getByRole('button', { name: 'Volver a analizar' }).click();
      await expect(page.getByText('Análisis actualizado.')).toBeAttached();
      await expect(outdated).toHaveCount(0);
    });

    test('si ese CV se borró en otra pestaña, lo dice y lo saca de la lista', async ({ page, context }) => {
      const [cvName, role] = [unique('Borrado sin guardar'), unique('Backend sin CV')];
      const cv = await createCv(page, cvName, []);
      await createCv(page, unique('Queda'), []);
      await createCv(page, unique('También queda'), []);
      await createJobPosting(page, role, SPANISH);
      const release = await leaveUnsaved(page, cv.url);
      await page.getByRole('link', { name: role, exact: true }).click();
      await page.getByLabel('CV base').selectOption({ label: `${cvName} (español)` });
      await deleteInAnotherTab(context, cvName);

      await page.getByRole('button', { name: 'Analizar oferta' }).click();
      release();
      await expect(page.getByText('Este CV ya no existe: se borró en otra pestaña. Elegí otro.')).toBeVisible();
      await expect(page.getByLabel('CV base').getByRole('option', { name: cvName })).toHaveCount(0);
      await expect(page.getByLabel('CV base')).toHaveValue('');
    });
  });

  test('con el CV elegido borrado en otra pestaña, lo dice y lo saca de la lista', async ({ page, context }) => {
    const [cvName, role] = [unique('Para borrar'), unique('Backend sin CV')];
    await createCv(page, cvName, []);
    await createCv(page, unique('Queda'), []);
    await createCv(page, unique('También queda'), []);
    await createJobPosting(page, role, SPANISH);
    await page.getByLabel('CV base').selectOption({ label: `${cvName} (español)` });

    await deleteInAnotherTab(context, cvName);

    await page.getByRole('button', { name: 'Analizar oferta' }).click();
    await expect(page.getByText('Este CV ya no existe: se borró en otra pestaña. Elegí otro.')).toBeVisible();
    await expect(page.getByLabel('CV base').getByRole('option', { name: cvName })).toHaveCount(0);
    await expect(page.getByLabel('CV base')).toHaveValue('');
    await removeJobPosting(page, role);
  });

  test('de una sección propia mal titulada, o sin título, va a su título en el editor', async ({ page }) => {
    const [cvName, role] = [unique('Con secciones propias'), unique('Backend con voluntariado')];
    await page.goto('/base-cvs/new');
    await page.getByLabel('Nombre').fill(cvName);
    await page.getByRole('button', { name: 'Crear CV base' }).click();
    const titles = page.getByLabel('Título de la sección');
    const paper = page.frameLocator('iframe[title="Vista previa del CV"]').getByRole('heading', { level: 2 });
    for (const [index, title] of ['Voluntariado', 'Mi recorrido', ''].entries()) {
      await page.getByRole('button', { name: 'Agregar sección', exact: true }).click();
      await expect(titles.nth(index)).toBeFocused();
      await page.keyboard.type(title);
      const section = page.getByRole('region', { name: title || 'Sección sin título', exact: true });
      await section.getByRole('button', { name: /^Agregar elemento/ }).click();
      await expect(section.getByLabel('Título del elemento')).toBeFocused();
      await page.keyboard.type('Colecta anual');
    }
    await expect(paper).toHaveText(['Voluntariado', 'Mi recorrido']);
    await expect(page.getByRole('status').filter({ hasText: /^Guardado$/ })).toBeVisible();

    await createJobPosting(page, role, SPANISH);
    await analyze(page, cvName, role);
    const analysisUrl = page.url();
    const sections = row(page, 'Títulos de sección');
    await expect(sections).toContainText('El título de la sección no es habitual.');
    await expect(sections).toContainText('Una sección no tiene título, y así no sale en el CV.');
    await expect(sections).not.toContainText('Sección: Voluntariado');
    await expectScreenOk(page);

    await sections.getByRole('link', { name: 'Sección: Mi recorrido, título' }).click();
    await expect(titles.nth(1)).toBeFocused();
    await expect(titles.nth(1)).toBeInViewport();
    await page.goto(analysisUrl);
    await sections.getByRole('link', { name: 'Sección sin título (3), título' }).click();
    await expect(titles.nth(2)).toBeFocused();
    await expect(titles.nth(2)).toBeInViewport();

    // Borrar el CV se lleva el análisis, y el diálogo lo dice.
    await page.goto('/base-cvs');
    await page.getByRole('button', { name: `Más acciones de «${cvName}»`, exact: true }).click();
    await page.getByRole('menuitem', { name: 'Borrar' }).click();
    const dialog = page.getByRole('dialog', { name: `¿Borrar «${cvName}»?` });
    await expect(dialog).toContainText('Se borran el CV, sus análisis y los PDF');
    await dialog.getByRole('button', { name: 'Borrar CV base' }).click();
    await expect(page.getByRole('link', { name: cvName, exact: true })).toHaveCount(0);
    await page.goto('/job-postings');
    await expect(page.getByRole('link', { name: `Analizar ${role}` })).toBeVisible();
    await page.getByRole('link', { name: role, exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(role);
    await expect(page.getByRole('list', { name: 'Análisis guardados' })).toHaveCount(0);
    await removeJobPosting(page, role);
  });

  test('un CV sin experiencia da cero años, sin brechas ni nada para corregir', async ({ page }) => {
    const [cvName, role] = [unique('Primer CV'), unique('Pasantía en desarrollo')];
    await createCv(page, cvName, []);
    await createJobPosting(page, role, 'Pasantía para estudiantes de Informática. No hace falta experiencia.');
    await analyze(page, cvName, role);

    await expect(row(page, 'Años de experiencia')).toContainText('0 años');
    await expect(page.getByRole('heading', { name: 'Brechas de más de 6 meses' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Para corregir' })).toHaveCount(0);
    await expectScreenOk(page);

    await page.getByRole('link', { name: 'Ver oferta' }).click();
    await removeJobPosting(page, role);
  });
});
