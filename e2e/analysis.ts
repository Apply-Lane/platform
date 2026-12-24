import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { expect } from './fixtures';

/** Un puesto cerrado y, ocho meses después, otro sin fecha de fin. */
export const GAP_AND_OPEN_JOB = [
  job('Desarrolladora backend', 'Almendra Software', '2025-01', null),
  job('Tester', 'Pampa Cloud', '2023-05', '2024-04'),
];

export function job(role: string, company: string, start: string | null, end: string | null) {
  return { id: randomUUID(), role, company, dates: { start, end, current: false }, bullets: [] };
}

/** Un CV base con un nombre único. Devuelve cómo volver a guardar sus puestos. */
export async function createCv(page: Page, name: string, experience: ReturnType<typeof job>[]) {
  await page.goto('/base-cvs/new');
  await page.getByLabel('Nombre').fill(name);
  await page.getByRole('button', { name: 'Crear CV base' }).click();
  await expect(page.getByLabel('Nombre completo')).toBeEditable();
  const url = new URL(page.url()).pathname;
  // Afuera del editor: con él abierto, su guardado y este chocarían.
  await page.goto('/base-cvs');
  let revision = 1;
  const save = async (jobs: typeof experience) => {
    const content = {
      schemaVersion: 1,
      contact: { fullName: 'Ana Ejemplo', email: 'ana@example.com', phone: '+54 9 11 0000-8841', links: [] },
      summary: null,
      experience: jobs,
      education: [],
      projects: [],
      skills: [],
      languages: [],
      certifications: [],
      customSections: [],
    };
    const response = await page.request.put(`${url}/content`, { data: { revision, content } });
    const saved = (await response.json()) as { ok: boolean; data: { revision: number } };
    expect(saved).toMatchObject({ ok: true });
    revision = saved.data.revision;
  };
  await save(experience);
  return { url, save };
}

export async function createJobPosting(page: Page, role: string, text: string) {
  await page.goto('/job-postings/new');
  await page.getByLabel('Empresa').fill('Nubix Pagos');
  await page.getByLabel('Puesto').fill(role);
  await page.getByLabel('Texto de la oferta').fill(text);
  await page.getByRole('button', { name: 'Guardar oferta' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(role);
}

export async function analyze(page: Page, cvName: string, role: string) {
  await page.getByLabel('CV base').selectOption({ label: `${cvName} (español)` });
  await page.getByRole('button', { name: 'Analizar oferta' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Análisis de ${role}`);
}

export async function removeJobPosting(page: Page, role: string) {
  await page.getByRole('button', { name: 'Borrar oferta' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Borrar oferta' }).click();
  await expect(page).toHaveURL('/job-postings');
  await expect(page.getByRole('link', { name: role })).toHaveCount(0);
}
