import { readFileSync } from 'node:fs';
import { emptyCvContent } from '../cv-content.js';
import type { CvContactDto, CvContentDto, CvDateRangeDto, CvExperienceDto } from '../cv-content.dto.js';
import { renderCvBody, renderCvDocument, renderCvShell } from './index.js';
import { renderSection } from './sections/section.js';

const sample = (name: string): CvContentDto =>
  JSON.parse(readFileSync(new URL(`../../../test/fixtures/cv/${name}.json`, import.meta.url), 'utf8'));

const withContact = (contact: Partial<CvContactDto>) =>
  renderCvBody({ ...emptyCvContent(), contact: { fullName: '', links: [], ...contact } }, 'es');
const withSummary = (text: string) =>
  renderCvBody({ ...emptyCvContent(), summary: { id: 'a3764302-b105-483d-8076-1d9b86a71f2e', text } }, 'es');
const job = (change: Partial<CvExperienceDto> = {}): CvExperienceDto => ({
  id: '3f0c4f0e-5a1b-4d53-9a51-6f1a3f7f9d10',
  role: 'Backend',
  company: 'Ejemplo SA',
  dates: { start: '2024-03', end: null, current: true },
  bullets: [],
  ...change,
});
const withJobs = (jobs: CvExperienceDto[], language: 'es' | 'en' = 'es') =>
  renderCvBody({ ...emptyCvContent(), experience: jobs }, language);
const bullet = (text: string) => ({ id: '0d7e4c33-6a52-4d0e-8a56-0f4b7a4b8f11', text });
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

  it('el resumen, los links, los puestos y los bullets llevan su id', () => {
    const cv = sample('cv-es');
    const html = renderCvBody(cv, 'es');

    for (const { id } of [cv.summary!, ...cv.contact.links, ...cv.experience.flatMap((job) => [job, ...job.bullets])])
      expect(html).toContain(`data-id="${id}"`);
  });

  it('cada puesto va en una línea, «Título · Empresa | mes año – mes año», con su ubicación y sus bullets debajo', () => {
    const html = renderCvBody(sample('cv-es'), 'es');

    expect(html).toContain('<h2>Experiencia laboral</h2>');
    const paragraphs = [...html.matchAll(/<(p|li)[^>]*>(.*?)<\/\1>/g)].map(([, , inner]) => visibleText(inner));
    expect(paragraphs).toContain('Desarrolladora backend semi-senior · Fintech Ejemplo S.A. | mar 2024 – Actualidad');
    expect(paragraphs).toContain('Córdoba (híbrido)');
    expect(paragraphs).toContain('Desarrolladora backend · Logística Ficticia SRL | ene 2022 – feb 2024');
    expect(paragraphs).toContain('Implementé autenticación con OAuth 2.0 y OpenID Connect para clientes B2B.');
  });

  it.each<[Partial<CvDateRangeDto>, string, string]>([
    [{ start: '2021-08', end: '2022-01' }, 'ago 2021 – ene 2022', 'Aug 2021 – Jan 2022'],
    [{ start: '2021-04', current: true }, 'abr 2021 – Actualidad', 'Apr 2021 – Present'],
    [{ start: '2019', end: '2021-12' }, '2019 – dic 2021', '2019 – Dec 2021'],
    [{ start: '2019', end: '2019' }, '2019', '2019'],
    [{ start: '2019-09' }, 'sep 2019', 'Sep 2019'],
    [{ end: '2020' }, '2020', '2020'],
  ])('las fechas %j salen en el idioma del CV', (dates, spanish, english) => {
    const jobs = [job({ dates: { start: null, end: null, current: false, ...dates } })];

    expect(visibleText(withJobs(jobs, 'es'))).toBe(`Experiencia laboralBackend · Ejemplo SA | ${spanish}`);
    expect(visibleText(withJobs(jobs, 'en'))).toBe(`Work ExperienceBackend · Ejemplo SA | ${english}`);
  });

  it('el espacio que queda al final de un bullet no sale en el papel', () => {
    expect(withJobs([job({ bullets: [bullet('hola ')] })])).toBe(withJobs([job({ bullets: [bullet('hola')] })]));
  });

  it('un bullet vacío no aparece, y un puesto sin bullets muestra solo su línea', () => {
    const html = withJobs([job({ bullets: [bullet(' '), bullet('')] })]);

    expect(visibleText(html)).toBe('Experiencia laboralBackend · Ejemplo SA | mar 2024 – Actualidad');
    expect(html).not.toContain('<ul>');
    expect(withJobs([job({ bullets: [bullet(''), bullet('Uno.')] })]).match(/<li/g)).toHaveLength(1);
  });

  it('un puesto a medio cargar no deja separadores sueltos, y uno vacío no aparece', () => {
    const noDates = { start: null, end: null, current: false };

    expect(visibleText(withJobs([job({ company: ' ', dates: noDates })]))).toBe('Experiencia laboralBackend');
    expect(visibleText(withJobs([job({ role: '' })]))).toBe('Experiencia laboralEjemplo SA | mar 2024 – Actualidad');
    expect(visibleText(withJobs([job({ role: '', company: '' })]))).toBe('Experiencia laboralmar 2024 – Actualidad');
    expect(visibleText(withJobs([job({ role: '', company: '', dates: noDates, bullets: [bullet('')] })]))).toBe('');
  });

  it('un CV vacío o con espacios no muestra secciones ni separadores', () => {
    expect(visibleText(renderCvBody(emptyCvContent(), 'es'))).toBe('');
    expect(visibleText(withSummary('  \n '))).toBe('');
    expect(visibleText(withContact({ email: ' ', phone: '', location: 'Rosario', links: [link(' ')] }))).toBe(
      'Rosario',
    );
  });

  it.each(['https://', 'https:///', 'mailto:', ' tel: '])(
    '«%s» a medio escribir no deja un separador suelto',
    (url) => {
      expect(visibleText(withContact({ location: 'Rosario', links: [link(url)] }))).toBe('Rosario');
    },
  );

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
      }) +
      withJobs([job({ role: attack, company: attack, location: attack, bullets: [bullet(attack)] })]);

    expect(html).not.toMatch(/<(img|script|\/style)/i);
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;&amp;');
  });

  it('las comillas de un link no agregan atributos', () => {
    const html = withContact({ links: [link(`mailto:a"onfocus="alert(1)`), link(`tel:1' autofocus='`)] });

    expect(html).toContain('<a href=');
    expect(html).not.toMatch(/["'] ?(onfocus|autofocus)=/);
  });

  it('escapa el título de una sección', () => {
    expect(renderSection({ title: 'Charlas & <b>más</b>', html: '<p>Uno</p>' })).toBe(
      '<section><h2>Charlas &amp; &lt;b&gt;más&lt;/b&gt;</h2><p>Uno</p></section>',
    );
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

  it.each([
    ['github.com/ana', 'https://github.com/ana'],
    ['ejemplo.com:8080/cv', 'https://ejemplo.com:8080/cv'],
    ['ana@example.com', 'mailto:ana@example.com'],
    ['tel:+5493415550100', 'tel:+5493415550100'],
  ])('«%s» va a «%s»', (url, href) => {
    expect(withContact({ links: [link(url)] })).toContain(`<a href="${href}"`);
  });

  it('no corta la línea en un guion, salvo que la palabra no entre en el papel', () => {
    expect(withSummary('Un rol semi-senior acá')).toContain('Un rol <span class="nowrap">semi-senior</span> acá');
    expect(withSummary(`semi-${'a'.repeat(200)}`)).not.toContain('nowrap');
  });

  it('publica el área útil de la página en píxeles enteros, como la redondea Chrome al imprimir', () => {
    const shell = renderCvShell();

    expect(shell).toContain('@page { size: 210mm 297mm; margin: 16mm 18mm; }');
    expect(shell).toContain('--page-content-height: 1002px;');
    expect(shell).toContain('.page { width: calc(658px + 36mm);');
  });

  it('sigue las reglas del papel de la nota de S2 (§10)', () => {
    const shell = renderCvShell();

    expect(shell).toMatch(/body {[^}]*font-variant-ligatures: no-common-ligatures;/);
    expect(shell).toMatch(/h2 {[^}]*break-after: avoid;/);
    expect(shell).toMatch(/p, li {[^}]*orphans: 2; widows: 2;/);
    expect(shell).toMatch(/\.entry {[^}]*break-inside: avoid;/);
    expect(shell).not.toMatch(/float|flex|text-align: right/);
    expect(shell).not.toContain('text-wrap: pretty');
  });

  it('el documento para el PDF está completo y no depende de ninguna dirección', () => {
    const html = renderCvDocument(sample('cv-en'), 'en', 'Ana & <Ejemplo>');

    expect(html).toMatch(/^<!doctype html><html lang="en"><head>/);
    expect(html).toContain('<title>Ana &amp; &lt;Ejemplo&gt;</title>');
    expect(html).toContain('@page { size: 210mm 297mm;');
    expect(html).toContain(`<body>${renderCvBody(sample('cv-en'), 'en')}</body>`);
    expect(html.match(/url\(data:font\/woff2;base64,/g)).toHaveLength(2);
    expect(html).not.toMatch(/<(link|script|base)/);
    expect(html).not.toMatch(/(href|src)="(?!https:|mailto:|tel:)/);
    expect(html).not.toMatch(/url\((?!data:)/);
  });
});
