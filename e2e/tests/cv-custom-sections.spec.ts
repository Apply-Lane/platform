import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { expect, expectScreenOk, test } from '../fixtures';

const paper = (page: Page) => page.frameLocator('iframe[title="Vista previa del CV"]').locator('main');
const paperTitles = (page: Page) => paper(page).getByRole('heading', { level: 2 });
const saved = (page: Page) => expect(page.getByRole('status').filter({ hasText: /^Guardado$/ })).toBeVisible();
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const section = (page: Page, name: string) => page.getByRole('region', { name, exact: true });
const titleField = (page: Page) => page.getByLabel('Título de la sección');
const titles = (page: Page) =>
  titleField(page).evaluateAll((fields) => fields.map((field) => (field as HTMLInputElement).value));

async function openNewCv(page: Page) {
  await page.goto('/base-cvs/new');
  await page.getByLabel('Nombre').fill(`Otras secciones ${randomUUID().slice(0, 8)}`);
  await page.getByRole('button', { name: 'Crear CV base' }).click();
  await expect(page.getByLabel('Nombre completo')).toBeEditable();
}

/** Con el teclado, desde el botón. */
async function addSection(page: Page, title: string, ...items: string[]) {
  await button(page, 'Agregar sección').press('Enter');
  await expect(titleField(page).last()).toBeFocused();
  await page.keyboard.type(title);
  for (const item of items) {
    const add = section(page, title).last().getByRole('button', { name: 'Agregar elemento a' });
    await add.press('Enter');
    await expect(section(page, title).last().getByLabel('Título del elemento').first()).toBeFocused();
    await page.keyboard.type(item);
  }
}

test.describe('Secciones que suma el usuario', () => {
  test('suma dos con el teclado, las ve en el papel y siguen ahí al recargar; borra una y la recupera', async ({
    page,
  }) => {
    await openNewCv(page);
    await addSection(page, 'Voluntariado', 'Colecta anual', 'Mentora');
    const mentoring = section(page, 'Voluntariado').getByRole('listitem', { name: 'Elemento 1', exact: true });
    await page.keyboard.press('Tab');
    await page.keyboard.type('Programa Ejemplo');
    await mentoring.getByLabel('Año de inicio').fill('2022');
    await mentoring.getByLabel('En curso').press('Space');
    await mentoring.getByRole('button', { name: 'Agregar bullet' }).press('Enter');
    await page.keyboard.type('Acompaño a estudiantes.');
    await addSection(page, 'Publicaciones', 'Probar sin simular');

    const expectBoth = async () => {
      await expect(paperTitles(page)).toHaveText(['Voluntariado', 'Publicaciones']);
      await expect(paper(page).locator('p, li')).toHaveText([
        'Mentora · Programa Ejemplo | 2022 – Actualidad',
        'Acompaño a estudiantes.',
        'Colecta anual',
        'Probar sin simular',
      ]);
    };
    await expectBoth();
    await saved(page);
    await expectScreenOk(page);
    await page.reload();
    await expect(titleField(page).first()).toBeEditable();
    expect(await titles(page)).toEqual(['Voluntariado', 'Publicaciones']);
    await expectBoth();

    await button(page, 'Borrar sección «Voluntariado»').press('Enter');
    const dialog = page.getByRole('dialog', { name: '¿Borrar «Voluntariado»?' });
    await expect(dialog).toContainText('Se borran también sus 2 elementos.');
    await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeFocused();
    await expectScreenOk(page);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(section(page, 'Publicaciones')).toBeFocused();
    await expect(paperTitles(page)).toHaveText(['Publicaciones']);

    await page.keyboard.press('ControlOrMeta+z');
    await expect(section(page, 'Voluntariado')).toBeFocused();
    await expectBoth();
    await saved(page);
  });

  test('sin elementos no sale en el papel; sin título se marca, no sale, y lo cargado se guarda igual', async ({
    page,
  }) => {
    await openNewCv(page);
    await addSection(page, 'Premios');
    await saved(page);
    await expect(paperTitles(page)).toHaveCount(0);
    await button(page, 'Agregar elemento a «Premios»').click();
    await page.keyboard.type('Hackatón');
    await expect(paperTitles(page)).toHaveText(['Premios']);

    await titleField(page).fill('');
    await expect(titleField(page)).toHaveAccessibleDescription('Falta el título. Sin él, la sección no sale en el CV.');
    await expect(titleField(page)).toHaveAttribute('aria-invalid', 'true');
    await expect(paperTitles(page)).toHaveCount(0);
    await page.getByRole('textbox', { name: 'Resumen' }).fill('Se guarda.');
    const preview = section(page, 'Vista previa');
    await expect(preview.getByText('Hay una sección sin título que no sale en el CV.')).toBeInViewport();
    await preview.getByRole('button', { name: 'Ir a la sección' }).click();
    await expect(section(page, 'Sección sin título')).toBeFocused();
    await expect(titleField(page)).toBeInViewport();
    await saved(page);
    await expectScreenOk(page);

    await page.reload();
    await expect(titleField(page)).toBeEditable();
    await expect(page.getByLabel('Título del elemento')).toHaveValue('Hackatón');
    await expect(page.getByRole('textbox', { name: 'Resumen' })).toHaveValue('Se guarda.');
    await titleField(page).fill('Premios');
    await expect(paperTitles(page)).toHaveText(['Resumen', 'Premios']);
    await expect(preview.getByText(/sin título/)).toHaveCount(0);
  });

  test('reordena los elementos de una sección con el teclado, y el foco sigue en el botón', async ({ page }) => {
    await openNewCv(page);
    await addSection(page, 'Charlas', 'Tres', 'Dos', 'Uno');
    const lines = paper(page).locator('p');
    await expect(lines).toHaveText(['Uno', 'Dos', 'Tres']);

    await button(page, 'Bajar elemento 1 de «Charlas»').press('Enter');
    await expect(button(page, 'Bajar elemento 2 de «Charlas»')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(button(page, 'Bajar elemento 3 de «Charlas»')).toBeFocused();
    await expect(lines).toHaveText(['Dos', 'Tres', 'Uno']);

    await button(page, 'Subir elemento 2 de «Charlas»').press('Space');
    await expect(button(page, 'Subir elemento 1 de «Charlas»')).toBeFocused();
    await expect(lines).toHaveText(['Tres', 'Dos', 'Uno']);
    await saved(page);
    await page.reload();
    await expect(titleField(page)).toBeEditable();
    await expect(lines).toHaveText(['Tres', 'Dos', 'Uno']);
  });

  test('un título repetido, uno igual al de una fija y uno larguísimo entran en el editor y en el papel', async ({
    page,
  }) => {
    await openNewCv(page);
    const long = `Charlas semi-públicas y ${'talleres de programación, '.repeat(7)}`.slice(0, 199).trim();
    const unbroken = 'x'.repeat(200);
    for (const title of ['Premios', 'Premios', 'Experiencia', long, unbroken]) {
      await button(page, 'Agregar sección').click();
      await expect(titleField(page).last()).toBeFocused();
      await page.keyboard.insertText(title);
      await titleField(page).last().press('Tab');
      await page.keyboard.press('Enter');
      await page.keyboard.insertText('Uno');
    }

    await expect(section(page, 'Premios')).toHaveCount(2);
    await expect(section(page, 'Experiencia')).toHaveCount(2);
    await expect(paperTitles(page)).toHaveText(['Premios', 'Premios', 'Experiencia', long, unbroken]);
    const overflow = await paper(page).evaluate((main) => main.scrollWidth - main.clientWidth);
    expect(overflow).toBe(0);
    await saved(page);
    await expectScreenOk(page);
  });
});
