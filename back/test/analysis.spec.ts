import { analyzeCv, type AnalysisInput } from '../src/analysis/analyze-cv.js';
import type { CvContentDto } from '../src/cv/index.js';
import { BASE_CVS } from '../src/sample-data/base-cvs.js';

const TODAY = '2026-12-24';
const COMPLETE = 'backend-es';
const WITH_GAP = 'full-stack-gap-es';
const NO_EXPERIENCE = 'data-internship-es';

/** Una copia del ejemplo, para cambiarla sin tocar la de los demás tests. */
function sample(key: string): CvContentDto {
  return structuredClone(BASE_CVS[key].content);
}

function analyze(content: CvContentDto, input: Partial<AnalysisInput> = {}) {
  return analyzeCv({ content, cvLanguage: 'es', jobPostingLanguage: 'es', today: TODAY, ...input });
}

function findings(content: CvContentDto, input: Partial<AnalysisInput> = {}) {
  return analyze(content, input)
    .parsing.checks.flatMap((check) => check.findings)
    .map(({ code, field }) => [code, field]);
}

function check(content: CvContentDto, name: string) {
  return analyze(content).parsing.checks.find((candidate) => candidate.check === name);
}

describe('Parseo', () => {
  it('un CV completo pasa los chequeos del contenido, y los del template salen como garantizados', () => {
    const { checks } = analyze(sample(COMPLETE)).parsing;

    expect(checks.map(({ check, status }) => [check, status])).toEqual([
      ['contact', 'passed'],
      ['section_titles', 'passed'],
      ['jobs', 'passed'],
      ['plain_text', 'passed'],
      ['no_references', 'passed'],
      ['text_layer', 'guaranteed'],
      ['file_size', 'guaranteed'],
      ['contact_in_body', 'guaranteed'],
      ['single_column', 'guaranteed'],
      ['date_format', 'guaranteed'],
      ['no_graphics', 'guaranteed'],
    ]);
    expect(findings(sample(COMPLETE))).toEqual([]);
  });

  it('el mismo CV da siempre el mismo resultado y no se modifica', () => {
    const content = sample(WITH_GAP);

    expect(analyze(content)).toEqual(analyze(sample(WITH_GAP)));
    expect(content).toEqual(sample(WITH_GAP));
  });

  it('un CV sin experiencia laboral no trae el chequeo de los puestos ni ningún hallazgo', () => {
    expect(check(sample(NO_EXPERIENCE), 'jobs')).toBeUndefined();
    expect(findings(sample(NO_EXPERIENCE))).toEqual([]);
  });

  describe('contacto', () => {
    it.each([
      ['sin email', { email: undefined }, ['email_missing', 'content.contact.email']],
      ['con el email en blanco', { email: '  ' }, ['email_missing', 'content.contact.email']],
      ['con un email mal escrito', { email: 'camila@' }, ['email_invalid', 'content.contact.email']],
      [
        'con dos emails en el campo',
        { email: 'a@example.com, b@example.com' },
        ['email_invalid', 'content.contact.email'],
      ],
      ['sin teléfono', { phone: undefined }, ['phone_missing', 'content.contact.phone']],
      ['con un teléfono mal escrito', { phone: 'llamame' }, ['phone_invalid', 'content.contact.phone']],
      [
        'con otro email al lado del nombre',
        { headline: 'Backend · otra@example.com' },
        ['email_repeated', 'content.contact.headline'],
      ],
      [
        'con otro teléfono en el lugar',
        { location: 'Córdoba · +54 9 351 555-1234' },
        ['phone_repeated', 'content.contact.location'],
      ],
      [
        'con otro teléfono al lado del título',
        { headline: 'Backend (351) 555-1234' },
        ['phone_repeated', 'content.contact.headline'],
      ],
      [
        'con dos teléfonos en el campo',
        { phone: '351 555-1234 / 351 555-1235' },
        ['phone_repeated', 'content.contact.phone'],
      ],
      [
        'con dos teléfonos cortos en el campo',
        { phone: '555-1234 / 555-1235' },
        ['phone_repeated', 'content.contact.phone'],
      ],
      [
        'con dos teléfonos unidos por «y»',
        { phone: '351 555-1234 y 351 555-1235' },
        ['phone_repeated', 'content.contact.phone'],
      ],
      [
        'con dos teléfonos separados por un guion',
        { phone: '351 555-1234 - 351 555-1235' },
        ['phone_repeated', 'content.contact.phone'],
      ],
    ])('%s', (_, change, expected) => {
      const content = sample(COMPLETE);
      Object.assign(content.contact, change);

      expect(findings(content)).toEqual([expected]);
      expect(check(content, 'contact')?.status).toBe('failed');
    });

    it('un email o un teléfono repetido en los links apunta a ese link', () => {
      const content = sample(COMPLETE);
      content.contact.links[0].url = 'mailto:camila.ferreyra@example.com';
      content.contact.links[1].url = 'tel:+5491100008841';

      expect(check(content, 'contact')?.findings).toMatchObject([
        { code: 'email_repeated', field: 'content.contact.links.0.url', elementId: content.contact.links[0].id },
        { code: 'phone_repeated', field: 'content.contact.links.1.url', elementId: content.contact.links[1].id },
      ]);
    });

    it('el nombre de un link no sale en el papel ni se edita: no se mira', () => {
      const content = sample(COMPLETE);
      content.contact.links[0].label = 'Escribime a otra@example.com 🚀';
      content.contact.links[1].label = 'WhatsApp +54 9 11 0000-8842';

      expect(findings(content)).toEqual([]);
    });

    it('un segundo email o teléfono en cualquier otro texto del CV también se marca', () => {
      const content = sample(COMPLETE);
      content.summary!.text = 'Escribime a otra.cuenta@example.com o al Tel: +54 9 351 555 9999.';
      content.experience[0].bullets[0].text = 'Más en otra@example.com';

      expect(findings(content)).toEqual([
        ['email_repeated', 'content.summary.text'],
        ['phone_repeated', 'content.summary.text'],
        ['email_repeated', 'content.experience.0.bullets.0.text'],
      ]);
    });

    it.each([
      'Publiqué en https://medium.com/@ana.dev sobre Node',
      'Cloné git@github.com:almendra/pagos.git',
      'Cloné git@gitlab.empresa.com:equipo/repo.git',
      'Migré git@ssh.dev.azure.com:v3/org/repo',
      'Conecté postgresql://app@db.empresa.com/app',
      'Conecté postgresql://app@db.empresa.com y mongodb://app:clave@db.empresa.com',
      'Migré de @nestjs/core@10.4.1 a la 12',
      'Presupuesto de +12.500.000.000 COP',
      'Ventas por +12.540.300.000 COP',
      'Ventas por +12.540.300.000 € en 2024',
      'Llevé la facturación a +12.500.000.000',
      'Mobile: 100 000 000 MAU',
      'Mobile: 125.400.300 MAU',
      'Ventas por +12 540 300 000 USD',
      'Bajé de 100.000 a 20.000 pedidos entre 2019 y 2024',
    ])('«%s» no es otro email ni otro teléfono', (text) => {
      const content = sample(COMPLETE);
      content.experience[0].bullets[0].text = text;

      expect(findings(content)).toEqual([]);
    });

    it.each(['ana@example.com.', 'ana@example.com.ar', 'Mail:ana@example.com', 'ana@example.com, Rosario'])(
      '«%s» sí es otro email',
      (text) => {
        const content = sample(COMPLETE);
        content.summary!.text = text;

        expect(findings(content)).toEqual([['email_repeated', 'content.summary.text']]);
      },
    );

    it('un guion adentro de un solo teléfono no lo parte en dos', () => {
      const content = sample(COMPLETE);
      content.contact.phone = '0351 155 - 555 1234';

      expect(findings(content)).toEqual([]);
    });

    it.each([
      '+34.612.345.678',
      '+54 9 351 555-1234',
      '(011) 4555-1234',
      '(2920) 42-1234',
      'Tel. 612.345.678',
      'Tel: 912.345.678',
      'Teléfono 555-1234',
      'Tel: 612 345 678 Madrid',
      '+34.612.345.678 Madrid',
      'Cel 099.123.456',
      'Móvil: 11-2034-2019',
      'Phone 351 555–1234',
      'WhatsApp 54 9 351 555-1234 o por mail',
      '351 555-1234 (WhatsApp)',
      '+34 612 345 678 MADRID',
      '+34 612 345 678\nDNI 123',
      '+34 612 345 678\n28001 Madrid',
      '+34 600 000 000',
      'Tel: 612 345 678 ES',
      'Tel. +34 600 000 000',
      'Tel. +34.600.000.000',
    ])('«%s» es un teléfono: lleva una señal clara', (text) => {
      const content = sample(COMPLETE);
      content.contact.location = `Córdoba · ${text}`;

      expect(findings(content)).toEqual([['phone_repeated', 'content.contact.location']]);
    });

    it.each([
      // Pueden ser un teléfono, pero nada lo dice.
      '612.345.678',
      '912.345.678',
      '099.123.456',
      '11-2034-2019',
      '351 555–1234',
      'New York, NY 10001-1234',
      'São Paulo 01310-100',
      'Calle 50 1234 1900 La Plata',
      'Av. Colón 1234 5000 Córdoba',
      'C1425 Buenos Aires',
      'DNI 40123456',
      'DNI: 40 123 456',
      'CUIT 20401234563',
      'CUIT 20-40123456-3',
      'RUT 12.345.678-9',
      'Matrícula 1234567',
      'Backend · 2019 - 2024',
      'Backend, 2019-03 - 2024-05',
      'Backend (2019 - 2024)',
      'Backend 2019-2024 (5 años)',
      'Backend (2019) 2020-2024',
      '12-05-2019',
      '03.2019 - 05.2024',
      '1000000 usuarios',
      'USD 1500000',
      '100.000-500.000 usuarios',
      'Datos para 1.000.000 usuarios',
      '+1.000.000 usuarios',
      'Chrome 120.0.6099.109',
      // La palabra está, y lo que sigue es otra cosa.
      'Desarrollo móvil 2019 - 2024',
      'Desarrollo mobile 03.2019 - 05.2024',
      'App móvil: 1000000 usuarios',
      'WhatsApp 10.000.000 de mensajes',
      'WhatsApp 2.23.10.77',
      'Windows Phone 10.0.15254.603',
      'iPhone 12 1234567',
    ])('«%s» no se marca como teléfono', (headline) => {
      const content = sample(COMPLETE);
      content.contact.headline = headline;

      expect(findings(content)).toEqual([]);
    });
  });

  describe('títulos de sección', () => {
    function titled(title: string) {
      const content = sample(COMPLETE);
      content.customSections[0].title = title;
      return content;
    }

    it.each([
      'Voluntariado',
      'PREMIOS',
      ' Publicaciones: ',
      'Premios y reconocimientos',
      'Volunteer Experience',
      'Capacitacion',
      'Licenses & Certifications',
      'Honors & Awards',
      'Awards, honors, and achievements',
      'Premios, reconocimientos y logros',
      'Awards and Honors',
      'Certificaciones y licencias',
      'Educación y formación',
      'Hobbies e intereses',
      'Charlas y presentaciones',
      'Actividades extracurriculares',
      'Extracurricular Activities',
      'Research Experience',
      'Relevant Coursework',
      'Talleres',
      'Certificados',
      'Volunteer',
    ])('«%s» es un título estándar', (title) => expect(findings(titled(title))).toEqual([]));

    it.each([
      ['', 'section_title_missing'],
      ['Mi recorrido', 'section_title_unusual'],
      ['Premios, cursos', 'section_title_combined'],
      ['Charlas y publicaciones', 'section_title_combined'],
      ['Education / Awards', 'section_title_combined'],
      ['Education & Awards', 'section_title_combined'],
      ['Idiomas e intereses', 'section_title_combined'],
      ['Investigación y desarrollo', 'section_title_unusual'],
    ])('«%s» da %s', (title, code) => {
      const content = titled(title);

      expect(check(content, 'section_titles')?.findings).toMatchObject([
        { code, field: 'content.customSections.0.title', elementId: content.customSections[0].id },
      ]);
    });

    it('un título sin ninguna palabra no es que falte: sale en el CV y no es habitual', () => {
      expect(findings(titled('★'))).toContainEqual(['section_title_unusual', 'content.customSections.0.title']);
    });

    it('de una sección sin título se avisa solo eso: lo demás no sale en el CV', () => {
      const content = titled(' ');
      content.customSections[0].items[0].title = 'Hackatón 🚀';
      content.customSections[0].items[0].bullets = [
        { id: '00000000-0000-4000-8000-0000000000f1', text: 'Referencias a pedido' },
      ];

      expect(findings(content)).toEqual([['section_title_missing', 'content.customSections.0.title']]);
    });

    it('una sección con solo «en curso» sale en el CV', () => {
      const content = titled('Mi recorrido');
      content.customSections[0].items = [
        {
          id: '00000000-0000-4000-8000-0000000000f2',
          title: '',
          dates: { start: null, end: null, current: true },
          bullets: [],
        },
      ];

      expect(findings(content)).toEqual([['section_title_unusual', 'content.customSections.0.title']]);
    });

    it('una sección sin nada cargado no sale en el CV y no se evalúa', () => {
      const content = titled('Mi recorrido');
      content.customSections[0].items = [];

      expect(findings(content)).toEqual([]);
    });
  });

  describe('puestos', () => {
    function withJob(change: object) {
      const content = sample(COMPLETE);
      Object.assign(content.experience[1], change);
      return content;
    }
    const dates = (start: string | null, end: string | null, current = false) => ({ dates: { start, end, current } });

    it.each([
      ['sin título', { role: ' ' }, ['role_missing', 'content.experience.1.role']],
      ['sin empresa', { company: '' }, ['company_missing', 'content.experience.1.company']],
      ['sin inicio', dates(null, '2025-02'), ['start_missing', 'content.experience.1.dates.start']],
      ['sin fin', dates('2024-08', null), ['end_missing', 'content.experience.1.dates.end']],
      ['con solo el año de inicio', dates('2024', '2025-02'), ['month_missing', 'content.experience.1.dates.start']],
      ['con solo el año de fin', dates('2024-08', '2025'), ['month_missing', 'content.experience.1.dates.end']],
      ['con un año imposible', dates('0202-08', '2025-02'), ['date_invalid', 'content.experience.1.dates.start']],
      ['con el fin antes del inicio', dates('2025-02', '2024-08'), ['dates_inverted', 'content.experience.1.dates']],
    ])('%s', (_, change, expected) => {
      expect(findings(withJob(change))).toEqual([expected]);
    });

    it('con las fechas invertidas y solo el año avisa las dos cosas', () => {
      expect(findings(withJob(dates('2025', '2024-08')))).toEqual([
        ['month_missing', 'content.experience.1.dates.start'],
        ['dates_inverted', 'content.experience.1.dates'],
      ]);
    });

    it.each(['2027-01', '2027'])('un trabajo actual no puede empezar en %s, que todavía no llegó', (start) => {
      expect(findings(withJob(dates(start, null, true)))).toContainEqual([
        'current_not_started',
        'content.experience.1.dates.start',
      ]);
      expect(findings(withJob(dates('2026-12', null, true)))).toEqual([]);
    });

    it('cada hallazgo nombra el puesto y guarda su id', () => {
      const content = withJob(dates('2024-08', null));

      expect(check(content, 'jobs')?.findings).toEqual([
        {
          code: 'end_missing',
          field: 'content.experience.1.dates.end',
          elementId: content.experience[1].id,
          name: 'Ayudante de desarrollo (medio tiempo) · Kiosco Digital',
          excerpt: null,
        },
      ]);
    });

    it('uno que solo tiene marcado «Trabajo actual» sale en el CV y se evalúa', () => {
      const content = withJob({ company: '', role: '', location: undefined, bullets: [], ...dates(null, null, true) });

      expect(findings(content)).toEqual([
        ['role_missing', 'content.experience.1.role'],
        ['company_missing', 'content.experience.1.company'],
        ['start_missing', 'content.experience.1.dates.start'],
      ]);
      expect(analyze(content).requirements.computed.experience.uncountedJobs).toBe(1);
    });

    it('un puesto recién agregado, sin nada cargado, no sale en el CV y no se evalúa', () => {
      const blank = { company: '', role: '', location: undefined, bullets: [], ...dates(null, null) };

      expect(findings(withJob(blank))).toEqual([]);
    });
  });

  describe('texto sin íconos ni caracteres raros', () => {
    function withBullet(text: string) {
      const content = sample(COMPLETE);
      content.experience[0].bullets[1].text = text;
      return content;
    }

    it.each([
      ['un emoji', 'Bajé los costos 🚀 y los tiempos 🚀', 'odd_characters', '🚀'],
      ['una barra dibujada', 'Python ████░', 'odd_characters', '█ ░'],
      ['una viñeta rara', '➤ Armé la API', 'odd_characters', '➤'],
      ['letras de fantasía', '𝗣𝘆', 'odd_characters', '𝗣 𝘆'],
      ['un carácter que no se pudo leer', 'Dise\uFFFDo', 'odd_characters', '\uFFFD'],
      ['letras espaciadas', 'D E S A R R O L L O de APIs', 'spaced_letters', 'D E S A R R O L L O'],
    ])('%s', (_, text, code, excerpt) => {
      const content = withBullet(text);

      expect(check(content, 'plain_text')?.findings).toEqual([
        {
          code,
          excerpt,
          field: 'content.experience.0.bullets.1.text',
          elementId: content.experience[0].bullets[1].id,
          name: 'Desarrolladora backend · Almendra Software',
        },
      ]);
    });

    it.each([
      'Migré de C a C++ · 31 % → 78 %',
      'Marca® y otra™ «así» — con ñ, ü y 90°',
      'Clases A, B y C',
      '• Armé la API',
    ])('«%s» está bien', (text) => expect(findings(withBullet(text))).toEqual([]));
  });

  describe('referencias', () => {
    it.each([
      'Referencias',
      'Referencias laborales',
      'Referencias personales y laborales',
      'Referencias disponibles',
      'Referencias laborales disponibles',
      'Referencias a disposición',
      'References',
      'Professional references',
      'Personal and Professional References',
    ])('una sección «%s» sobra, y no se avisa además por el título', (title) => {
      const content = sample(COMPLETE);
      content.customSections[1].title = title;

      expect(findings(content)).toEqual([['references', 'content.customSections.1.title']]);
    });

    it.each(['Referencias a pedido.', 'Referencias disponibles a solicitud', 'References available upon request'])(
      'el renglón «%s» también',
      (text) => {
        const content = sample(COMPLETE);
        content.summary!.text = `Desarrollo APIs.\n${text}`;

        expect(findings(content)).toEqual([['references', 'content.summary.text']]);
      },
    );

    it.each([
      'Se entregan referencias a pedido',
      'Puedo enviar referencias si se solicitan.',
      'Envío referencias laborales a pedido',
      'Referencias disponibles',
      'Referencias laborales disponibles',
      'Referencias a disposición',
      'Cuento con referencias laborales',
      'Dispongo de referencias',
      'Professional references available upon request',
    ])('el bullet «%s» también', (text) => {
      const content = sample(COMPLETE);
      content.experience[0].bullets[0].text = text;

      expect(findings(content)).toEqual([['references', 'content.experience.0.bullets.0.text']]);
    });

    it.each([
      'Validé referencias cruzadas a pedido del equipo de datos.',
      'Entrego referencias de producto a pedido del equipo de ventas.',
      'Documenté referencias a pedido',
      'Presenté referencias a pedido',
      'Cuento con referencias de rendimiento de cada servicio.',
      'Referencias disponibles en la documentación de la API.',
    ])('«%s» no ofrece referencias', (text) => {
      const content = sample(COMPLETE);
      content.experience[0].bullets[0].text = text;

      expect(findings(content)).toEqual([]);
    });
  });

  it('una sección de referencias bibliográficas no es de referencias laborales', () => {
    const content = sample(COMPLETE);
    content.customSections[1].title = 'Referencias bibliográficas';

    expect(findings(content)).toEqual([['section_title_unusual', 'content.customSections.1.title']]);
  });
});

describe('Textos largos', () => {
  // Con un costo cuadrático cada uno tardaba más de diez segundos; ahora, milésimas. El margen es a propósito.
  const LIMIT_MS = 3_000;

  it.each([
    '-',
    ' ',
    '1 ',
    '1',
    'a',
    'a@',
    '@',
    '(',
    '(12)',
    '+1',
    'tel ',
    'tel: ',
    'a ',
    'a.',
    '12 - ',
    '2019-',
    '://a',
    'a:',
    '100 000 000 ',
    ', ',
    '. ',
  ])(
    'un CV lleno de renglones de «%s» se analiza sin trabar al back',
    (piece) => {
      const content = sample(COMPLETE);
      const text = `a${piece.repeat(1_990 / piece.length)}a`;
      content.experience[0].bullets = Array.from({ length: 430 }, (_, index) => ({ id: `${index}`, text }));

      const start = performance.now();
      analyze(content);
      expect(performance.now() - start).toBeLessThan(LIMIT_MS);
    },
    60_000,
  );
});

describe('Datos calculados', () => {
  const START = '2023-05';

  /** Un CV con estos puestos, del más viejo al más nuevo. `null` como fin de un puesto sin `current` es que falta. */
  function withJobs(...jobs: [start: string | null, end: string | null | 'current'][]) {
    const content = sample(WITH_GAP);
    const [job] = content.experience;
    content.experience = jobs.map(([start, end], index) => ({
      ...job,
      id: `00000000-0000-4000-8000-00000000000${index}`,
      company: `Empresa ${index}`,
      dates: { start, end: end === 'current' ? null : end, current: end === 'current' },
    }));
    return content;
  }
  const computed = (content: CvContentDto, input: Partial<AnalysisInput> = {}) =>
    analyze(content, input).requirements.computed;
  const gaps = (content: CvContentDto) => computed(content).gaps.map(({ from, to, months }) => [from, to, months]);

  describe('años de experiencia', () => {
    it.each([
      ['un puesto cuenta su primer y su último mes', [[START, '2024-04']], 12],
      ['un puesto actual cuenta hasta hoy', [['2026-01', 'current']], 12],
      ['un fin que todavía no llegó cuenta hasta hoy', [['2026-11', '2027-06']], 2],
      [
        'dos puestos superpuestos no suman dos veces',
        [
          [START, '2024-04'],
          ['2024-01', '2024-06'],
        ],
        14,
      ],
      [
        'un puesto adentro de otro no suma',
        [
          [START, '2024-04'],
          ['2023-08', '2023-10'],
        ],
        12,
      ],
      [
        'un puesto que empieza el mes en que termina el otro no suma ese mes dos veces',
        [
          [START, '2023-08'],
          ['2023-08', '2023-09'],
        ],
        5,
      ],
    ] as [string, Parameters<typeof withJobs>, number][])('%s', (_, jobs, months) => {
      expect(computed(withJobs(...jobs)).experience).toEqual({ months, uncountedJobs: 0, notStartedJobs: 0 });
    });

    it.each([
      ['con solo el año', ['2023', '2024-04']],
      ['sin fin', [START, null]],
      ['sin inicio', [null, '2024-04']],
      ['con el fin antes del inicio', ['2024-04', START]],
      ['con un año imposible', ['0202-04', '2024-04']],
      ['actual que empieza en el futuro', ['2027-02', 'current']],
    ] as [string, [string | null, string | null]][])('un puesto %s no se suma, y se dice', (_, job) => {
      expect(computed(withJobs(job, ['2026-01', 'current'])).experience).toEqual({
        months: 12,
        uncountedJobs: 1,
        notStartedJobs: 0,
      });
    });

    it('un puesto que todavía no empezó no suma, y no es lo mismo que no tener ninguno', () => {
      expect(computed(withJobs(['2027-02', '2027-08']))).toMatchObject({
        experience: { months: 0, uncountedJobs: 0, notStartedJobs: 1 },
        gaps: [],
      });
    });

    it('un CV sin experiencia laboral da cero, sin brechas', () => {
      expect(computed(sample(NO_EXPERIENCE))).toMatchObject({
        experience: { months: 0, uncountedJobs: 0, notStartedJobs: 0 },
        gaps: [],
      });
    });

    it('una pasantía cuenta como cualquier puesto', () => {
      const content = sample(COMPLETE);
      expect(content.experience.at(-1)?.role).toContain('pasantía');

      // De abril de 2022 a hoy, sin huecos.
      expect(computed(content).experience.months).toBe(57);
      content.experience.pop();
      expect(computed(content).experience.months).toBe(46);
    });

    it('depende del día de quien lo pide y no del reloj del servidor', () => {
      const content = withJobs(['2026-01', 'current']);

      expect(computed(content, { today: '2026-12-31' }).experience.months).toBe(12);
      expect(computed(content, { today: '2027-01-01' }).experience.months).toBe(13);
    });
  });

  describe('brechas', () => {
    it('una de ocho meses se señala, con el puesto anterior', () => {
      const content = sample(WITH_GAP);

      expect(computed(content).gaps).toEqual([
        {
          from: '2025-05',
          to: '2025-12',
          months: 8,
          untilToday: false,
          mayBeCovered: false,
          field: 'content.experience.1.dates.end',
          elementId: content.experience[1].id,
          name: 'Desarrollador frontend junior · Pampa Cloud',
        },
      ]);
    });

    it('una de seis meses justos no, y una de siete sí', () => {
      expect(gaps(withJobs([START, '2024-06'], ['2025-01', 'current']))).toEqual([]);
      expect(gaps(withJobs([START, '2024-05'], ['2025-01', 'current']))).toEqual([['2024-06', '2024-12', 7]]);
    });

    it('otro puesto que cubre el hueco la borra, sin importar el orden en el CV', () => {
      expect(gaps(withJobs(['2025-01', 'current'], [START, '2025-02'], [START, '2024-01']))).toEqual([]);
    });

    it('desde el último puesto hasta hoy también cuenta', () => {
      expect(computed(withJobs([START, '2026-03'])).gaps).toMatchObject([
        { from: '2026-04', to: '2026-12', months: 9, untilToday: true },
      ]);
    });

    it('se señala aunque otro puesto no tenga fecha de fin', () => {
      const content = withJobs(['2022-01', null], [START, '2025-04'], ['2026-01', 'current']);

      expect(gaps(content)).toEqual([['2025-05', '2025-12', 8]]);
      expect(findings(content)).toEqual([['end_missing', 'content.experience.0.dates.end']]);
    });

    describe('que quizás cubre un puesto con las fechas incompletas o no válidas', () => {
      const covered = (content: CvContentDto) =>
        computed(content).gaps.map(({ from, months, mayBeCovered }) => [from, months, mayBeCovered]);

      it.each([
        [
          'sin ninguna fecha',
          [
            ['2015-01', '2016-12'],
            [null, null],
            ['2019-01', 'current'],
          ],
          ['2017-01', 24],
        ],
        [
          'sin fin, que empezó antes',
          [
            ['2018-01', null],
            ['2019-01', '2019-12'],
          ],
          ['2020-01', 84],
        ],
        [
          'actual sin inicio',
          [
            ['2015-01', '2016-12'],
            ['2019-01', '2020-12'],
            [null, 'current'],
          ],
          ['2017-01', 24],
        ],
        [
          'con un fin imposible',
          [
            ['2019-01', '2099-01'],
            ['2021-01', '2021-12'],
          ],
          ['2022-01', 60],
        ],
        [
          'con las fechas invertidas',
          [
            ['2015-01', '2015-12'],
            ['2016-01', '2016-06'],
            ['2025-05', '2025-01'],
            ['2026-01', 'current'],
          ],
          ['2016-07', 102],
        ],
        [
          'actual que empieza en el futuro',
          [
            ['2015-01', '2016-12'],
            ['2019-01', '2026-11'],
            ['2027-05', 'current'],
          ],
          ['2017-01', 24],
        ],
      ] as [string, Parameters<typeof withJobs>, [string, number]][])('%s: lo dice', (_, jobs, gap) => {
        expect(covered(withJobs(...jobs))).toContainEqual([...gap, true]);
      });

      it.each([
        ['sin fechas', [null, null], 'start'],
        ['sin fin', ['2016-02', null], 'end'],
        ['actual sin inicio', [null, 'current'], 'start'],
        ['actual que empieza en el futuro', ['2027-05', 'current'], 'start'],
        ['con un fin imposible', ['2016-02', '2099-01'], 'end'],
        ['con las fechas invertidas', ['2018-05', '2018-01'], 'start'],
      ] as [string, [string | null, string | null], string][])('apunta a la fecha del puesto %s', (_, dates, bound) => {
        const content = withJobs(['2015-01', '2015-12'], dates, ['2019-01', '2019-12']);

        const covered = computed(content).gaps.filter(({ mayBeCovered }) => mayBeCovered);
        expect(covered.length).toBeGreaterThan(0);
        for (const gap of covered) {
          expect(gap).toMatchObject({
            field: `content.experience.1.dates.${bound}`,
            elementId: content.experience[1].id,
          });
        }
      });

      it.each([
        [
          'empezó después de la brecha',
          [
            [START, '2024-04'],
            ['2025-01', null],
          ],
          ['2024-05', 8],
        ],
        [
          'terminó antes de la brecha',
          [
            [null, '2023-02'],
            [START, '2024-04'],
            ['2025-01', 'current'],
          ],
          ['2024-05', 8],
        ],
      ] as [string, Parameters<typeof withJobs>, [string, number]][])('uno que %s no puede cubrirla', (_, jobs, gap) =>
        expect(covered(withJobs(...jobs))).toEqual([[...gap, false]]),
      );
    });

    it.each([
      ['sin fin, antes de otro', [START, null], ['2026-01', 'current']],
      ['sin fin, el último', ['2023-01', '2023-05'], ['2023-06', null]],
      ['sin inicio', ['2023-01', '2023-05'], [null, '2026-12']],
      ['con solo el año', ['2023-01', '2023-12'], ['2024', '2026']],
      ['con las fechas invertidas y solo el año', ['2026', '2025-06'], ['2026-12', 'current']],
    ] as [string, [string, string | null], [string | null, string | null]][])(
      'un puesto %s no inventa una brecha: puede cubrirla',
      (_, first, second) => expect(gaps(withJobs(first, second))).toEqual([]),
    );
  });

  describe('idioma', () => {
    it.each([
      ['es', 'en', true],
      ['en', 'en', false],
      ['es', 'es', false],
      ['en', 'es', false],
    ] as const)('CV en %s y oferta en %s: aviso %s', (cvLanguage, jobPostingLanguage, needsEnglishCv) => {
      expect(computed(sample(COMPLETE), { cvLanguage, jobPostingLanguage }).language).toEqual({
        cv: cvLanguage,
        jobPosting: jobPostingLanguage,
        needsEnglishCv,
      });
    });
  });
});
