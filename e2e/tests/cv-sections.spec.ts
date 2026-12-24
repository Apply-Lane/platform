import { randomUUID } from 'node:crypto';
import type { Locator, Page } from '@playwright/test';
import { expect, expectScreenOk, test } from '../fixtures';

const paper = (page: Page) => page.frameLocator('iframe[title="Vista previa del CV"]').locator('main');
const paperTitles = (page: Page) => paper(page).getByRole('heading', { level: 2 });
const saved = (page: Page) => expect(page.getByRole('status').filter({ hasText: /^Guardado$/ })).toBeVisible();
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const section = (page: Page, name: string) => page.getByRole('region', { name, exact: true });
const item = (page: Page, name: string) => page.getByRole('listitem', { name, exact: true });
const skills = (page: Page) => page.getByRole('textbox', { name: /^Skill \d+$/ });
const values = (fields: Locator) =>
  fields.evaluateAll((elements) => elements.map((element) => (element as HTMLInputElement).value));

async function openNewCv(page: Page, language = 'Español') {
  await page.goto('/base-cvs/new');
  await page.getByLabel('Nombre').fill(`Secciones ${randomUUID().slice(0, 8)}`);
  await page.getByLabel('Idioma').selectOption(language);
  await page.getByRole('button', { name: 'Crear CV base' }).click();
  await expect(page.getByLabel('Nombre completo')).toBeEditable();
}

/** Agrega un elemento con el teclado y escribe en su primer campo. */
async function add(page: Page, noun: string, text: string) {
  await button(page, `Agregar ${noun}`).press('Enter');
  await expect(page.getByRole('listitem').getByRole('textbox').and(page.locator(':focus'))).toBeVisible();
  await page.keyboard.type(text);
}

async function fillEverySection(page: Page) {
  await add(page, 'estudio', 'Ingeniería Informática');
  await page.getByLabel('Institución').fill('Universidad Ejemplo');
  await page.getByLabel('Área').fill('Sistemas distribuidos');
  await item(page, 'Estudio 1').getByLabel('Mes de inicio').selectOption({ index: 3 });
  await item(page, 'Estudio 1').getByLabel('Año de inicio').fill('2022');
  await item(page, 'Estudio 1').getByLabel('En curso').check();

  await add(page, 'proyecto', 'Turnero');
  await item(page, 'Proyecto 1').getByLabel('Link').fill('https://github.com/ana-ejemplo/turnero');
  await page.getByLabel('Tecnologías').fill('Go, Node.js');
  await item(page, 'Proyecto 1').getByLabel('Año de inicio').fill('2024');
  await item(page, 'Proyecto 1').getByRole('button', { name: 'Agregar bullet' }).press('Enter');
  await page.keyboard.type('Lo usan 9 profesores.');

  await add(page, 'grupo', 'Web');
  await page.keyboard.press('Tab');
  await page.keyboard.type('React, CSS');

  await add(page, 'idioma', 'Inglés');
  await page.keyboard.press('Tab');
  await page.keyboard.type('B2');

  await add(page, 'certificación', 'CKAD');
  await page.getByLabel('Emitida por').fill('Fundación Ejemplo');
  await page.getByLabel('Mes de emisión').selectOption({ index: 11 });
  await page.getByLabel('Año de emisión').fill('2023');
}

test.describe('Las demás secciones del CV', () => {
  test('carga todas, las ve en el papel con las fechas de siempre y las encuentra igual al recargar', async ({
    page,
  }) => {
    await openNewCv(page);
    await expect(paperTitles(page)).toHaveCount(0);
    await fillEverySection(page);

    const expectPaper = async () => {
      await expect(paperTitles(page)).toHaveText([
        'Educación',
        'Proyectos',
        'Habilidades',
        'Idiomas',
        'Certificaciones',
      ]);
      await expect(paper(page).locator('p, li')).toHaveText([
        'Ingeniería Informática · Universidad Ejemplo | mar 2022 – Actualidad',
        'Sistemas distribuidos',
        'Turnero | 2024',
        'Tecnologías: Go, Node.js',
        'github.com/ana-ejemplo/turnero',
        'Lo usan 9 profesores.',
        'Web: React, CSS',
        'Inglés: B2',
        'CKAD · Fundación Ejemplo | nov 2023',
      ]);
    };
    await expectPaper();
    await saved(page);
    await expectScreenOk(page);

    await page.reload();
    await expect(page.getByLabel('Institución')).toBeEditable();
    await expect(page.getByLabel('Tecnologías')).toHaveValue('Go, Node.js');
    await expect(page.getByLabel('Año de emisión')).toHaveValue('2023');
    expect(await values(skills(page))).toEqual(['React', 'CSS']);
    await expectPaper();
  });

  test('en un CV en inglés, los títulos y las fechas del papel salen en inglés', async ({ page }) => {
    await openNewCv(page, 'Inglés');
    await fillEverySection(page);

    await expect(paperTitles(page)).toHaveText(['Education', 'Projects', 'Skills', 'Languages', 'Certifications']);
    await expect(paper(page)).toContainText('| Mar 2022 – Present');
    await expect(paper(page)).toContainText('Technologies: Go, Node.js');
    await expect(paper(page)).toContainText('| Nov 2023');
  });

  test('una lista de skills se pega de una vez o se escribe de corrido, sin tocar el mouse', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await openNewCv(page);
    await add(page, 'grupo', 'Web');
    await page.keyboard.press('Tab');
    await page.evaluate(() => navigator.clipboard.writeText('React, Node, SQL'));
    await page.keyboard.press('ControlOrMeta+v');
    await expect(skills(page)).toHaveCount(3);
    await expect(skills(page).nth(2)).toBeFocused();

    await page.keyboard.type(', Excel (tablas, macros)');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Go');
    await expect.poll(() => values(skills(page))).toEqual(['React', 'Node', 'SQL', 'Excel (tablas, macros)', 'Go']);
    await expect(paper(page).locator('p')).toHaveText('Web: React, Node, SQL, Excel (tablas, macros), Go');
    await expectScreenOk(page);

    await button(page, 'Subir skill 5 de grupo 1').press('Enter');
    await expect(button(page, 'Subir skill 4 de grupo 1')).toBeFocused();
    await button(page, 'Borrar skill 1 de grupo 1').press('Enter');
    await expect.poll(() => values(skills(page))).toEqual(['Node', 'SQL', 'Go', 'Excel (tablas, macros)']);
    await saved(page);
    await page.reload();
    await expect(skills(page)).toHaveCount(4);
    expect(await values(skills(page))).toEqual(['Node', 'SQL', 'Go', 'Excel (tablas, macros)']);
  });

  test('en cada sección se reordena y se borra con el teclado, y vacía desaparece del papel', async ({ page }) => {
    await openNewCv(page);
    for (const [noun, title, paperTitle, label] of [
      ['estudio', 'Educación', 'Educación', 'Título o carrera'],
      ['proyecto', 'Proyectos', 'Proyectos', 'Nombre del proyecto'],
      ['idioma', 'Idiomas', 'Idiomas', 'Idioma'],
      ['certificación', 'Certificaciones', 'Certificaciones', 'Nombre de la certificación'],
    ] as const) {
      const names = () => values(section(page, title).getByRole('listitem').getByLabel(label, { exact: true }));
      await add(page, noun, 'Uno');
      await add(page, noun, 'Dos');
      const before = await names();
      await expect(paperTitles(page)).toHaveText([paperTitle]);

      await button(page, `Subir ${noun} 2`).press('Enter');
      await expect(button(page, `Subir ${noun} 1`)).toBeFocused();
      await expect.poll(names).toEqual(before.toReversed());

      await button(page, `Borrar ${noun} 1`).press('Enter');
      await button(page, `Borrar ${noun} 1`).press('Enter');
      await expect(button(page, `Agregar ${noun}`)).toBeFocused();
      await expect(paperTitles(page)).toHaveCount(0);
    }
    await saved(page);
  });

  test('arrastra una skill con el mouse', async ({ page }) => {
    await openNewCv(page);
    await add(page, 'grupo', 'Web');
    await page.keyboard.press('Tab');
    await page.keyboard.type('React, Node, SQL');
    const handle = item(page, 'Skill 1').locator('[data-drag-handle]');
    await handle.evaluate((grip) => grip.scrollIntoView({ block: 'center' }));
    const { x, y, width, height } = (await handle.boundingBox())!;

    await page.mouse.move(x + width / 2, y + height / 2);
    await page.mouse.down();
    await page.mouse.move(x + width / 2, y + height / 2 + 200, { steps: 8 });
    await page.mouse.up();

    await expect.poll(() => values(skills(page))).toEqual(['Node', 'SQL', 'React']);
  });

  test('lo que falta y un link sin https se marcan, y se guarda igual', async ({ page }) => {
    await openNewCv(page);
    await add(page, 'certificación', 'CKAD');
    await page.getByLabel('Link', { exact: true }).fill('http://example.com');
    await page.getByLabel('Nombre de la certificación').fill('');
    await page.getByRole('textbox', { name: 'Resumen' }).fill('Se guarda.');

    await expect(page.getByLabel('Link', { exact: true })).toHaveAccessibleDescription(/Cambiá http:/);
    await expect(page.getByLabel('Nombre de la certificación')).toHaveAccessibleDescription(
      'Falta el nombre de la certificación.',
    );
    await saved(page);
    await expectScreenOk(page);
  });
});
