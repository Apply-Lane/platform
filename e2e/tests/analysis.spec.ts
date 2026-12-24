import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { analyze, createCv, createJobPosting, GAP_AND_OPEN_JOB, removeJobPosting } from '../analysis';
import { expect, expectScreenOk, test } from '../fixtures';

const SPANISH = 'Buscamos una persona para el equipo de pagos, con Node y PostgreSQL.';

// Todos los tests comparten la cuenta local: cada CV y cada oferta llevan un nombre único.
const unique = (name: string) => `${name} ${randomUUID().slice(0, 8)}`;
const row = (page: Page, title: string) =>
  page.getByRole('listitem').filter({ has: page.getByRole('heading', { level: 4, name: title }) });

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
    await expect(row(page, 'Años de experiencia')).toContainText('1 año');
    const jobs = row(page, 'Datos de cada puesto');
    await expect(jobs).toContainText('Falta la fecha de fin.');
    await expectScreenOk(page);
    const analysisUrl = page.url();

    await jobs.getByRole('link', { name: 'Experiencia: Desarrolladora backend · Almendra Software' }).click();
    await expect(page).toHaveURL(`${cv.url}#experience.0.dates.end`);
    await expect(page.getByLabel('Nombre completo')).toBeEditable();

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
