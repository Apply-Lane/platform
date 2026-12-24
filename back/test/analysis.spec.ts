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
    ])('«%s» es un título estándar', (title) => expect(findings(titled(title))).toEqual([]));

    it.each([
      ['', 'section_title_missing'],
      ['Mi recorrido', 'section_title_unusual'],
      ['Premios, cursos', 'section_title_combined'],
      ['Charlas y publicaciones', 'section_title_combined'],
      ['Education / Awards', 'section_title_combined'],
      ['Investigación y desarrollo', 'section_title_unusual'],
    ])('«%s» da %s', (title, code) => {
      const content = titled(title);

      expect(check(content, 'section_titles')?.findings).toMatchObject([
        { code, field: 'content.customSections.0.title', elementId: content.customSections[0].id },
      ]);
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
    it.each(['Referencias', 'Referencias laborales', 'References', 'Professional references'])(
      'una sección «%s» sobra, y no se avisa además por el título',
      (title) => {
        const content = sample(COMPLETE);
        content.customSections[1].title = title;

        expect(findings(content)).toEqual([['references', 'content.customSections.1.title']]);
      },
    );

    it.each(['Referencias a pedido.', 'Referencias disponibles a solicitud', 'References available upon request'])(
      'el renglón «%s» también',
      (text) => {
        const content = sample(COMPLETE);
        content.summary!.text = `Desarrollo APIs.\n${text}`;

        expect(findings(content)).toEqual([['references', 'content.summary.text']]);
      },
    );

    it('hablar de referencias en un bullet no es una sección de referencias', () => {
      const content = sample(COMPLETE);
      content.experience[0].bullets[0].text = 'Validé referencias cruzadas a pedido del equipo de datos.';

      expect(findings(content)).toEqual([]);
    });
  });

  it('una sección de referencias bibliográficas no es de referencias laborales', () => {
    const content = sample(COMPLETE);
    content.customSections[1].title = 'Referencias bibliográficas';

    expect(findings(content)).toEqual([['section_title_unusual', 'content.customSections.1.title']]);
  });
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
      ['un puesto que todavía no empezó no cuenta', [['2027-02', 'current']], 0],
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
      expect(computed(withJobs(...jobs)).experience).toEqual({ months, uncountedJobs: 0 });
    });

    it.each([
      ['con solo el año', ['2023', '2024-04']],
      ['sin fin', [START, null]],
      ['sin inicio', [null, '2024-04']],
      ['con el fin antes del inicio', ['2024-04', START]],
      ['con un año imposible', ['0202-04', '2024-04']],
    ] as [string, [string | null, string | null]][])('un puesto %s no se suma, y se dice', (_, job) => {
      expect(computed(withJobs(job, ['2026-01', 'current'])).experience).toEqual({ months: 12, uncountedJobs: 1 });
    });

    it('un CV sin experiencia laboral da cero, sin brechas', () => {
      expect(computed(sample(NO_EXPERIENCE))).toMatchObject({ experience: { months: 0, uncountedJobs: 0 }, gaps: [] });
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
