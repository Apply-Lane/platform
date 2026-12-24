import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { analyze, createCv, createJobPosting, job, removeJobPosting } from '../analysis';
import { expect, expectScreenOk, test } from '../fixtures';
import { test as llmTest } from '../llm';

const RELATIVE_DATE = readFileSync(
  new URL('../../back/test/fixtures/job-posting/relative-date.txt', import.meta.url),
  'utf8',
);
const paths = [
  '/',
  '/base-cvs',
  '/base-cvs/new',
  '/job-postings',
  '/job-postings/new',
  '/applications',
  '/cv-versions',
  '/account',
  '/account/llm',
];
const widths = [1920, 1024, 1023, 768, 640, 639, 390, 360];

test.describe('Anchos', () => {
  for (const path of paths) {
    test(`${path} entra en todos los anchos`, async ({ page }) => {
      await page.goto(path);
      await expectToFit(page);
    });
  }

  test('el editor de un CV base entra en todos los anchos', async ({ page }) => {
    await page.goto('/base-cvs/new');
    await page.getByLabel('Nombre').fill(`Anchos ${randomUUID().slice(0, 8)}`);
    await page.getByRole('button', { name: 'Crear CV base' }).click();
    await page.getByRole('button', { name: 'Agregar link' }).click();
    await page.getByRole('textbox', { name: 'Link 1' }).fill(`https://example.com/${'proyecto-'.repeat(20)}`);
    for (let count = 0; count < 2; count++) await page.getByRole('button', { name: 'Agregar puesto' }).click();
    const job = page.getByRole('listitem', { name: 'Puesto 1', exact: true });
    await job.getByLabel('Empresa').fill('Empresa-'.repeat(20));
    await job.getByRole('button', { name: 'Agregar bullet' }).click();
    await page.keyboard.insertText(`${'palabra-'.repeat(30)}\nOtro.`);
    for (const noun of ['estudio', 'proyecto', 'grupo', 'idioma', 'certificación', 'sección', 'elemento']) {
      await page.getByRole('button', { name: `Agregar ${noun}` }).click();
      await page.keyboard.insertText('nombre-'.repeat(25));
    }
    await page.getByRole('textbox', { name: 'Skill 1' }).fill(`${'skill-'.repeat(25)}, Go`);
    await expect(page.getByRole('status').filter({ hasText: 'Guardado' })).toBeVisible();
    for (const width of widths) {
      await page.setViewportSize({ width, height: 800 });
      // El papel se vuelve a escalar un cuadro después de que cambia el ancho.
      await expect.poll(() => overflowing(page), { message: `elementos fuera de su lugar a ${width} px` }).toEqual([]);
    }
    await expectScreenOk(page);
  });

  test('una oferta y su análisis entran en todos los anchos', async ({ page }) => {
    const cvName = `Anchos-${randomUUID().slice(0, 8)}-${'largo-'.repeat(12)}`;
    const role = `Puesto-${randomUUID().slice(0, 8)}-${'largo-'.repeat(12)}`;
    await createCv(page, cvName, [
      job('Puesto-'.repeat(20), 'Empresa-'.repeat(20), '2025', null),
      job('Tester', 'Empresa-'.repeat(20), '2020-05', '2021-04'),
      job('Una palabra que no se corta', 'x'.repeat(60), '2019-05', null),
    ]);
    await createJobPosting(page, role, 'Buscamos una persona para el equipo de pagos.');
    await analyze(page, cvName, role);
    await expectToFit(page);
    await page.getByRole('link', { name: 'Ver oferta' }).click();
    await expect(page.getByRole('list', { name: 'Análisis guardados' })).toBeVisible();
    await expectToFit(page);
    await page.goto('/job-postings');
    await expectToFit(page);
    await page.getByRole('link', { name: role, exact: true }).click();
    await removeJobPosting(page, role);
  });

  llmTest('/account/llm con el LLM configurado entra en todos los anchos', async ({ page, llm }) => {
    await llm.configure();
    await page.goto('/account/llm');
    await expect(page.getByRole('heading', { name: 'LLM configurado' })).toBeVisible();
    await expectToFit(page);
  });

  llmTest('/job-postings/new con los datos completados entra en todos los anchos', async ({ page, llm }) => {
    await llm.configure();
    await page.goto('/job-postings/new');
    await page.getByLabel('Texto de la oferta').fill(RELATIVE_DATE);
    await page.getByRole('button', { name: 'Completar datos con Claude' }).click();
    await expect(page.getByText('revisar', { exact: true })).toBeVisible();
    await expectToFit(page);
  });

  test('en una pantalla angosta la navegación se abre encima y se cierra al elegir', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto('/');
    const nav = page.getByRole('navigation', { name: 'Principal' });
    await expect(nav).toBeHidden();

    await page.getByRole('button', { name: 'Expandir navegación' }).click();
    await expect(nav.getByRole('link', { name: 'Inicio' })).toBeFocused();
    await expectScreenOk(page);

    await nav.getByRole('link', { name: 'Cuenta' }).click();
    await expect(page).toHaveURL('/account');
    await expect(nav).toBeHidden();
  });
});

async function expectToFit(page: Page) {
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  for (const width of widths) {
    await page.setViewportSize({ width, height: 800 });
    expect(await overflowing(page), `elementos fuera de su lugar a ${width} px`).toEqual([]);
  }
  await expectScreenOk(page);
}

function overflowing(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('header *, main *')]
      .filter((element) => {
        const { left, right, width } = element.getBoundingClientRect();
        const container = element.closest('header, main')!.getBoundingClientRect();
        return width > 1 && (right > container.right + 1 || left < container.left - 1);
      })
      .map((element) => element.outerHTML.slice(0, 120)),
  );
}
