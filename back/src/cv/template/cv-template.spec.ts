import { randomUUID } from 'node:crypto';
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
const withContent = (content: Partial<CvContentDto>, language: 'es' | 'en' = 'es') =>
  renderCvBody({ ...emptyCvContent(), ...content }, language);
const id = () => randomUUID();
const noDates = { start: null, end: null, current: false };
/** El texto de cada párrafo y bullet, en orden. */
const lines = (html: string) =>
  [...html.matchAll(/<(p|li)[^>]*>(.*?)<\/\1>/g)].map(([, , inner]) => visibleText(inner));
const titles = (html: string) => [...html.matchAll(/<h2>(.*?)<\/h2>/g)].map(([, title]) => visibleText(title));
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

  it('cada elemento del CV lleva su id', () => {
    const cv = sample('cv-es');
    const html = renderCvBody(cv, 'es');
    const elements = [
      cv.summary!,
      ...cv.contact.links,
      ...[...cv.experience, ...cv.education, ...cv.projects].flatMap((entry) => [entry, ...entry.bullets]),
      ...cv.skills.flatMap((group) => [group, ...group.skills]),
      ...cv.languages,
      ...cv.certifications,
      ...cv.customSections.flatMap(({ items }) => items.flatMap((item) => [item, ...item.bullets])),
    ];

    for (const { id } of elements) expect(html.split(`data-id="${id}"`)).toHaveLength(2);
  });

  it('cada puesto va en una línea, «Título · Empresa | mes año – mes año», con su ubicación y sus bullets debajo', () => {
    const html = renderCvBody(sample('cv-es'), 'es');

    expect(html).toContain('<h2>Experiencia laboral</h2>');
    const paragraphs = lines(html);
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
    expect(visibleText(withJobs([job({ company: ' ', dates: noDates })]))).toBe('Experiencia laboralBackend');
    expect(visibleText(withJobs([job({ role: '' })]))).toBe('Experiencia laboralEjemplo SA | mar 2024 – Actualidad');
    expect(visibleText(withJobs([job({ role: '', company: '' })]))).toBe('Experiencia laboralmar 2024 – Actualidad');
    expect(visibleText(withJobs([job({ role: '', company: '', dates: noDates, bullets: [bullet('')] })]))).toBe('');
  });

  it.each([
    ['es', ['Resumen', 'Experiencia laboral', 'Educación', 'Proyectos', 'Habilidades', 'Idiomas', 'Certificaciones']],
    ['en', ['Summary', 'Work Experience', 'Education', 'Projects', 'Skills', 'Languages', 'Certifications']],
  ] as const)(
    'en un CV en «%s» las secciones salen en orden y con su título en ese idioma, y las del usuario al final',
    (language, sectionTitles) => {
      expect(titles(renderCvBody(sample('cv-es'), language))).toEqual([...sectionTitles, 'Voluntariado']);
    },
  );

  it('la educación va como un puesto: «Título · Institución | fechas», con el área y los bullets debajo', () => {
    const education = [
      {
        id: id(),
        degree: 'Ingeniería Informática',
        institution: 'Universidad Ejemplo',
        area: 'Sistemas distribuidos',
        dates: { start: '2022-03', end: null, current: true },
        bullets: [bullet('Promedio 8,2.')],
      },
      { id: id(), degree: '', institution: 'Escuela Ejemplo', dates: { ...noDates, end: '2021' }, bullets: [] },
      { id: id(), degree: ' ', institution: '', dates: noDates, bullets: [] },
    ];

    expect(lines(withContent({ education }))).toEqual([
      'Ingeniería Informática · Universidad Ejemplo | mar 2022 – Actualidad',
      'Sistemas distribuidos',
      'Promedio 8,2.',
      'Escuela Ejemplo | 2021',
    ]);
  });

  it('un proyecto muestra sus fechas, sus tecnologías y su link como texto visible', () => {
    const project = {
      id: id(),
      name: 'cv-lint',
      url: 'https://github.com/ana/cv-lint/',
      dates: { start: '2025', end: '2025', current: false },
      technologies: ['Go', ' ', 'GitHub Actions'],
      bullets: [bullet('Revisa un PDF.')],
    };
    const html = withContent({ projects: [project] });

    expect(lines(html)).toEqual([
      'cv-lint | 2025',
      'Tecnologías: Go, GitHub Actions',
      'github.com/ana/cv-lint',
      'Revisa un PDF.',
    ]);
    expect(html).toContain('<a href="https://github.com/ana/cv-lint/">');
    expect(lines(withContent({ projects: [project] }, 'en'))[1]).toBe('Technologies: Go, GitHub Actions');
  });

  it('un proyecto a medio cargar muestra solo lo que tiene', () => {
    const empty = { id: id(), name: '', technologies: [], bullets: [] };

    expect(lines(withContent({ projects: [{ ...empty, name: 'cv-lint' }] }))).toEqual(['cv-lint']);
    expect(lines(withContent({ projects: [{ ...empty, technologies: ['Go'] }] }))).toEqual(['Tecnologías: Go']);
    expect(visibleText(withContent({ projects: [{ ...empty, url: 'https://', technologies: [''] }] }))).toBe('');
  });

  it('sin nombre, el link ocupa su lugar y no queda suelto abajo', () => {
    const project = { id: id(), name: ' ', url: 'https://github.com/ana/turnero', technologies: [], bullets: [] };
    const html = withContent({
      projects: [project, { ...project, id: id(), dates: { start: '2024', end: null, current: false } }],
      certifications: [{ id: id(), name: '', issuer: 'CNCF', url: 'https://example.com/ckad' }],
    });

    expect(lines(html)).toEqual([
      'github.com/ana/turnero',
      'github.com/ana/turnero | 2024',
      'CNCF',
      'example.com/ckad',
    ]);
    expect(html).toContain('<p class="line"><span class="name"><span class="nowrap"><a href="https://github.com');
  });

  it('las skills van como texto plano, un renglón por grupo, y el nombre del grupo es opcional', () => {
    const group = (name: string, ...names: string[]) => ({
      id: id(),
      name,
      skills: names.map((name) => ({ id: id(), name })),
    });
    const html = withContent({
      skills: [group('Lenguajes', 'C#', ' ', 'Go'), group('', 'Docker'), group('Datos', ''), group('Vacío')],
    });

    expect(lines(html)).toEqual(['Lenguajes: C#, Go', 'Docker']);
    expect(visibleText(withContent({ skills: [group('Datos', '')] }))).toBe('');
    expect(lines(withContent({ skills: [group('Lenguajes: ', 'Go'), group(':', 'Docker')] }))).toEqual([
      'Lenguajes: Go',
      'Docker',
    ]);
  });

  it('los idiomas van en una línea, cada uno con su nivel', () => {
    const language = (language: string, level: string) => ({ id: id(), language, level });

    expect(
      lines(
        withContent({
          languages: [language('Español', 'nativo'), language('Inglés', ' '), language('', ''), language('', 'B2')],
        }),
      ),
    ).toEqual(['Español: nativo · Inglés · B2']);
    expect(visibleText(withContent({ languages: [language(' ', '')] }))).toBe('');
  });

  it('una certificación muestra quién la emite, su fecha y su link', () => {
    const certifications = [
      { id: id(), name: 'CKAD', issuer: 'Fundación Ejemplo', date: '2023-11', url: 'example.com/ckad' },
      { id: id(), name: 'Primeros auxilios' },
      { id: id(), name: '' },
    ];

    expect(lines(withContent({ certifications }))).toEqual([
      'CKAD · Fundación Ejemplo | nov 2023',
      'example.com/ckad',
      'Primeros auxilios',
    ]);
    expect(lines(withContent({ certifications }, 'en'))[0]).toBe('CKAD · Fundación Ejemplo | Nov 2023');
  });

  it('una sección del usuario va como las demás: «Título · Dónde | fechas», con los bullets debajo', () => {
    const items = [
      {
        id: id(),
        title: 'Mentora',
        subtitle: 'Programa Ejemplo',
        dates: { start: '2022', end: null, current: true },
        bullets: [bullet('Acompaño a estudiantes.')],
      },
      { id: id(), title: 'Colecta anual', bullets: [bullet(' ')] },
      { id: id(), title: '', bullets: [] },
    ];
    const content = { customSections: [{ id: id(), title: 'Voluntariado', items }] };

    expect(lines(withContent(content))).toEqual([
      'Mentora · Programa Ejemplo | 2022 – Actualidad',
      'Acompaño a estudiantes.',
      'Colecta anual',
    ]);
    expect(lines(withContent(content, 'en'))[0]).toBe('Mentora · Programa Ejemplo | 2022 – Present');
  });

  it('cada sección del usuario lleva su título como lo escribió, aunque se repita o sea el de una fija', () => {
    const section = (title: string) => ({ id: id(), title, items: [{ id: id(), title: 'Uno', bullets: [] }] });
    const customSections = ['Premios', 'Premios', 'Experiencia laboral', ' Charlas & más '].map(section);

    expect(titles(withContent({ experience: [job()], customSections }))).toEqual([
      'Experiencia laboral',
      'Premios',
      'Premios',
      'Experiencia laboral',
      'Charlas &amp; más',
    ]);
    expect(titles(withContent({ customSections }, 'en'))).toContain('Premios');
  });

  it('una sección del usuario sin elementos o sin título no aparece en el papel', () => {
    const item = { id: id(), title: 'Mentora', bullets: [] };
    const blank = { id: id(), title: ' ', bullets: [bullet('')] };
    const paper = (title: string, items: CvContentDto['customSections'][number]['items']) =>
      visibleText(withContent({ customSections: [{ id: id(), title, items }] }));

    expect(paper('Voluntariado', [])).toBe('');
    expect(paper('Voluntariado', [blank])).toBe('');
    expect(paper(' ', [item])).toBe('');
    expect(paper('Voluntariado', [item])).toBe('VoluntariadoMentora');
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
      withJobs([job({ role: attack, company: attack, location: attack, bullets: [bullet(attack)] })]) +
      withContent({
        education: [
          { id: id(), degree: attack, institution: attack, area: attack, dates: noDates, bullets: [bullet(attack)] },
        ],
        projects: [{ id: id(), name: attack, url: attack, technologies: [attack], bullets: [bullet(attack)] }],
        skills: [{ id: id(), name: attack, skills: [{ id: id(), name: attack }] }],
        languages: [{ id: id(), language: attack, level: attack }],
        certifications: [{ id: id(), name: attack, issuer: attack, url: `https://example.com/${attack}` }],
        customSections: [
          {
            id: id(),
            title: attack,
            items: [{ id: id(), title: attack, subtitle: attack, bullets: [bullet(attack)] }],
          },
        ],
      });

    expect(html).not.toMatch(/<(img|script|\/style)/i);
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;&amp;');
  });

  it('las comillas de un link no agregan atributos', () => {
    const html = withContact({ links: [link(`mailto:a"onfocus="alert(1)`), link(`tel:1' autofocus='`)] });

    expect(html).toContain('<a href=');
    expect(html).not.toMatch(/["'] ?(onfocus|autofocus)=/);
  });

  it('un título largo no parte una palabra con guion', () => {
    expect(renderSection({ title: 'Charlas semi-públicas', html: '' })).toContain(
      '<h2>Charlas <span class="nowrap">semi-públicas</span></h2>',
    );
    expect(renderSection({ title: `semi-${'a'.repeat(40)}`, html: '' })).not.toContain('nowrap');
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

  it('un link que entra en un renglón no se parte; uno de letras anchas o en el nombre, que va más grande, sí', () => {
    const usual = `github.com/ana-ejemplo/${'turnos-online-'.repeat(4)}`;
    const wide = `EXAMPLE.COM/${'WM'.repeat(30)}`;

    expect(withContact({ links: [link(usual)] })).toContain('nowrap');
    expect(withContact({ links: [link(wide)] })).not.toContain('nowrap');
    expect(withContact({ links: [link('李'.repeat(60))] })).not.toContain('nowrap');
    expect(withContact({ fullName: 'Ana García-Ejemplo' })).toContain('nowrap');
    expect(withContact({ fullName: `Ana ${'García-Ejemplo-'.repeat(4)}` })).not.toContain('nowrap');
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
    expect(shell).toMatch(/h2 {[^}]*break-after: avoid; break-inside: avoid;/);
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
