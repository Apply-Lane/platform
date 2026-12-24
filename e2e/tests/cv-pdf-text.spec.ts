import type { APIRequestContext } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { expect, test } from '../fixtures';
import { generateCvs } from '../generated-cvs';
import { jobs, paperText, readCv, readTwoPageCv, type Cv, type Language } from '../paper-text';
import { readPdf } from '../pdf';

const API_URL = process.env.E2E_API_URL;
const MB = 1024 * 1024;

interface Extraction {
  texts: Record<string, string>;
  fonts: { name: string; embedded: boolean; unicode: boolean }[];
  images: number;
}

function extract(pdf: Buffer): Extraction {
  const output = execFileSync('docker', ['compose', 'exec', '-T', 'text-extractors', 'python', '/extract.py'], {
    cwd: new URL('../..', import.meta.url),
    input: pdf,
    maxBuffer: 16 * MB,
  });
  return JSON.parse(output.toString());
}

async function exportCv(
  request: APIRequestContext,
  created: Set<string>,
  name: string,
  language: Language,
  content: object,
) {
  const call = async (method: 'post' | 'put', path: string, data: object) => {
    const response = await request[method](`${API_URL}/api/${path}`, { data });
    expect(response.ok(), await response.text()).toBe(true);
    return response.json();
  };
  const { id, content: empty } = await call('post', 'base-cvs', { name, language });
  created.add(`base-cvs/${id}`);
  const { revision } = await call('put', `base-cvs/${id}/content`, { revision: 1, content: { ...empty, ...content } });
  const exported = await call('post', `base-cvs/${id}/exports`, { revision });
  const file = await request.get(`${API_URL}/api/cv-exports/${exported.id}/pdf`);
  expect(file.ok()).toBe(true);
  return file.body();
}

/**
 * Sin NFKC y sin tocar los espacios duros: una ligadura o un carácter invisible tienen que verse como diferencia.
 * La viñeta cuenta como espacio: según el sistema, Chrome la escribe o la dibuja.
 */
const asRead = (text: string) =>
  text
    .replace(/[ \n\r\t\f•]+/g, ' ')
    .trim()
    .toLowerCase();

const longest = generateCvs(20, 24).reduce((a, b) => (paperText(b, 'es').length > paperText(a, 'es').length ? b : a));

/** Los generados tienen puestos más altos que una página, que sí se parten. */
const CASES: { name: string; language: Language; cv: Cv; pages?: number }[] = [
  { name: 'cv-es', language: 'es', cv: readCv('cv-es'), pages: 2 },
  { name: 'cv-en', language: 'en', cv: readCv('cv-en'), pages: 1 },
  { name: 'dos páginas con todas las secciones', language: 'es', cv: await readTwoPageCv(), pages: 2 },
  { name: 'uno muy largo, generado', language: 'es', cv: longest },
];

// ADR-0007, decisión 10.
test.describe('El PDF exportado, leído por extractores de texto', () => {
  test.skip(!API_URL, 'Corre solo con `npm run stack`.');
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== 'notebook-dark', 'El PDF es igual en todos los tamaños y modos.');
  });

  for (const { name, language, cv, pages } of CASES) {
    test(`dice todo y en orden, sin caracteres raros: ${name}`, async ({ request, created }) => {
      const pdf = await exportCv(request, created, name, language, cv);

      const { texts, fonts, images } = extract(pdf);
      const read = await readPdf(pdf);

      const expected = asRead(paperText(cv, language));
      for (const [extractor, text] of Object.entries({ ...texts, 'pdf.js': read.pages.join('\n') })) {
        expect(asRead(text), extractor).toBe(expected);
      }
      expect(images).toBe(0);
      expect(fonts.length).toBeGreaterThan(0);
      for (const font of fonts) {
        expect(font).toEqual({ name: expect.stringMatching(/\+Geist/), embedded: true, unicode: true });
      }
      expect(pdf.byteLength).toBeLessThan(2.5 * MB);
      expect(read).toMatchObject({ language, tagged: true, title: cv.contact.fullName, pageSizes: ['0 0 595 842'] });
      // Si algo desborda el papel, Chrome achica la página entera sin avisar.
      expect(read.fontSizes).toEqual([9, 10, 18]);
      if (!pages) return;
      expect(read.pages).toHaveLength(pages);
      const whole = (job: string) => read.pages.some((page) => asRead(page).includes(job));
      const split = jobs(cv, language).filter((job) => !whole(asRead(job)));
      expect(split, 'puestos partidos entre dos páginas').toEqual([]);
    });
  }

  test('un texto pegado desde otro PDF se puede buscar: sin ligaduras, guiones blandos ni tildes separadas', async ({
    request,
    created,
  }) => {
    const summary = { id: randomUUID(), text: 'Programacio\u0301n: o\uFB01cina, Post\u00ADgre\u200BSQL' };

    const { texts } = extract(await exportCv(request, created, 'Texto pegado', 'es', { summary }));

    for (const [extractor, text] of Object.entries(texts)) {
      expect(asRead(text), extractor).toContain('programación: oficina, postgresql');
    }
  });

  test('imprime los símbolos, los emojis y los alfabetos que la tipografía del CV no trae', async ({
    request,
    created,
  }) => {
    // De a uno: un extractor puede leer seguidos los que van separados.
    const readable = [...'✓✔✗★☆⇒➜⟶◆☎✉', '🚀', '✅', '李明', 'さくら', '김민준', 'สมชาย', 'דוד', 'Արամ', '∈'];
    // Cada extractor ordena o une distinto las letras de estos: alcanza con que tengan dibujo.
    const drawn = ['محمد علي', 'अमित', 'রহিম', 'தமிழ்'];
    const summary = { id: randomUUID(), text: [...readable, ...drawn].join(' ; ') };

    const { texts, fonts } = extract(await exportCv(request, created, 'Símbolos', 'es', { summary }));

    for (const [extractor, text] of Object.entries(texts)) {
      for (const sample of readable) expect(text, extractor).toContain(sample);
      expect(text, extractor).not.toContain('(cid:');
    }
    for (const alphabet of ['Arabic|DejaVu', 'Devanagari', 'Bengali', 'Tamil']) {
      expect(fonts.map(({ name }) => name)).toContainEqual(expect.stringMatching(alphabet));
    }
  });
});
