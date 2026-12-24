import { readFileSync } from 'node:fs';
import { emptyCvContent } from '../cv-content.js';
import type { CvContactDto, CvContentDto } from '../cv-content.dto.js';
import { renderCvBody, renderCvHead } from './index.js';

const sample = (name: string): CvContentDto =>
  JSON.parse(readFileSync(new URL(`../../../test/fixtures/cv/${name}.json`, import.meta.url), 'utf8'));

const withContact = (contact: Partial<CvContactDto>) =>
  renderCvBody({ ...emptyCvContent(), contact: { fullName: '', links: [], ...contact } }, 'es');
const withSummary = (text: string) =>
  renderCvBody({ ...emptyCvContent(), summary: { id: 'a3764302-b105-483d-8076-1d9b86a71f2e', text } }, 'es');
const link = (url: string) => ({ id: '52ba7ffd-29ce-4619-b25d-d981e35908c6', label: '', url });
const visibleText = (html: string) => html.replace(/<[^>]+>/g, '');

describe('Template del CV', () => {
  it('muestra el contacto separado con « · », con cada link como texto visible', () => {
    const html = renderCvBody(sample('cv-es'), 'es');

    expect(visibleText(html)).toContain(
      'Ana Sofía Ejemplo NúñezDesarrolladora backend semi-senior' +
        'ana.ejemplo+cv@example.com · +54 9 11 5555-0100 · Córdoba, Argentina · ' +
        'www.linkedin.com/in/ana-sofia-ejemplo-nunez-0000000000 · github.com/ana-ejemplo',
    );
    expect(html).toContain('href="mailto:ana.ejemplo+cv@example.com"');
    expect(html).toContain('href="https://github.com/ana-ejemplo"');
  });

  it.each([
    ['es', 'Resumen'],
    ['en', 'Summary'],
  ] as const)('en un CV en «%s» el resumen se titula «%s»', (language, title) => {
    const html = renderCvBody(sample(`cv-${language}`), language);

    expect(html).toContain(`<h2>${title}</h2>`);
    expect(html).toContain(`lang="${language}"`);
  });

  it('el resumen y cada link llevan su id', () => {
    const cv = sample('cv-es');
    const html = renderCvBody(cv, 'es');

    for (const { id } of [cv.summary!, ...cv.contact.links]) expect(html).toContain(`data-id="${id}"`);
  });

  it('un CV vacío o con espacios no muestra secciones ni separadores', () => {
    expect(visibleText(renderCvBody(emptyCvContent(), 'es'))).toBe('');
    expect(visibleText(withSummary('  \n '))).toBe('');
    expect(visibleText(withContact({ email: ' ', phone: '', location: 'Rosario', links: [link(' ')] }))).toBe(
      'Rosario',
    );
  });

  it('un salto de línea en el resumen es un párrafo nuevo', () => {
    expect(withSummary('Uno.\n\nDos.')).toContain('<p>Uno.</p><p>Dos.</p>');
  });

  it('escapa todo lo que escribió el usuario', () => {
    const attack = `"><img src=x onerror='alert(1)'></style><script>alert(1)</script>&`;
    const html =
      withSummary(attack) +
      withContact({
        fullName: attack,
        headline: attack,
        email: attack,
        phone: attack,
        location: attack,
        links: [link(attack), link(`https://example.com/${attack}`)],
      });

    expect(html).not.toMatch(/<(img|script|\/style)/i);
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;&amp;');
  });

  it.each([
    'javascript:alert(1)',
    ' JaVaScRiPt:alert(1)',
    'java\nscript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:x',
    'file:///etc/passwd',
    'http://example.com',
    'no es un link',
  ])('«%s» se ve como texto, sin hipervínculo', (url) => {
    const html = withContact({ links: [link(url)] });

    expect(html).not.toContain('<a ');
    expect(visibleText(html)).not.toBe('');
  });

  it('sin esquema, el link va a https', () => {
    expect(withContact({ links: [link('github.com/ana')] })).toContain('<a href="https://github.com/ana"');
  });

  it('no corta la línea en un guion, salvo que la palabra no entre en el papel', () => {
    expect(withSummary('Un rol semi-senior acá')).toContain('Un rol <span class="nowrap">semi-senior</span> acá');
    expect(withSummary(`semi-${'a'.repeat(200)}`)).not.toContain('nowrap');
  });

  it('publica la altura útil de la página, que sale del mismo tamaño que @page', () => {
    const head = renderCvHead();

    expect(head).toContain('@page { size: 210mm 297mm; margin: 16mm 18mm; }');
    expect(head).toContain('--page-content-height: 265mm;');
  });
});
