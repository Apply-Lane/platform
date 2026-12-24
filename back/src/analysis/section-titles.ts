/**
 * Los temas que los parsers documentan como secciones y cómo se titulan (nota de filtros ATS, §3, «Títulos de sección
 * estándar»). Qué título cuenta para cada tema es criterio nuestro: ninguna fuente publica una lista cerrada.
 */
const STANDARD_TITLES = [
  'experiencia, experiencia laboral, experiencia profesional, experience, work experience, professional experience, employment, employment history, work history',
  'educacion, formacion, formacion academica, estudios, education',
  'skills, habilidades, habilidades tecnicas, conocimientos, conocimientos tecnicos, competencias, aptitudes, technical skills',
  'resumen, perfil, perfil profesional, objetivo, objetivo profesional, summary, professional summary, profile, objective',
  'proyectos, proyectos personales, projects, personal projects',
  'idiomas, languages',
  'certificaciones, certificados, licencias, certifications, certificates, licenses',
  'cursos, talleres, capacitacion, capacitaciones, formacion complementaria, materias relevantes, courses, workshops, training, coursework, relevant coursework',
  'publicaciones, articulos, libros, publications, articles, books',
  'charlas, conferencias, ponencias, presentaciones, talks, conferences, speaking, presentations',
  'patentes, patents',
  'premios, reconocimientos, distinciones, logros, awards, honors, achievements',
  'voluntariado, voluntariados, trabajo voluntario, experiencia de voluntariado, volunteer, volunteering, volunteer work, volunteer experience, community service',
  'intereses, intereses personales, hobbies, pasatiempos, interests',
  'asociaciones, afiliaciones, afiliaciones profesionales, membresias, associations, memberships, professional affiliations',
  'actividades extracurriculares, extracurriculares, extracurricular activities, extracurriculars',
  'investigacion, experiencia en investigacion, experiencia de investigacion, research, research experience',
].map((topic) => topic.split(', '));

/** De qué tema es cada título. */
const TOPICS = new Map(STANDARD_TITLES.flatMap((titles, topic) => titles.map((title) => [title, topic] as const)));
const SEPARATOR = /\s*[,/&+|·]\s*|\s+(?:y|e|and)\s+/;

const KIND = '(?:laborales|personales|profesionales|academicas|comerciales)';
const ENGLISH_KIND = '(?:professional|personal|work|academic|character)';
/** «Referencias bibliográficas» es otra cosa. */
const REFERENCES = new RegExp(
  `^(?:referencias(?: ${KIND}(?:(?:, | y | e | o )${KIND})*)?|(?:${ENGLISH_KIND}(?:(?:, | and | & | or )${ENGLISH_KIND})* )?(?:references|referees))$`,
);
const ON_REQUEST = '(?:a pedido|a solicitud|bajo pedido|si se solicitan|(?:up)?on request)';
const OFFERS = [
  /^(?:referencias disponibles|references available|available references)$/,
  new RegExp(`^(?:referencias|references)\\b[^.]{0,40}\\b${ON_REQUEST}\\b`),
  // «Se entregan referencias a pedido»: el verbo es de entregarlas y no sigue nada.
  new RegExp(
    `^(?:(?:se|puedo|podemos) )?(?:entreg|envi|ofre[cz]|brind|present|d[ao]|cuento con|tengo)\\p{L}* (?:mis |las )?referencias(?: ${KIND})? ${ON_REQUEST}$`,
    'u',
  ),
];

export type SectionTitleProblem = 'missing' | 'combined' | 'unusual';

/** Un título que junta palabras del mismo tema, como «Premios y reconocimientos», es uno solo. */
export function sectionTitleProblem(title: string): SectionTitleProblem | null {
  const plain = simplify(title);
  if (plain === '') return 'missing';
  if (TOPICS.has(plain)) return null;
  const topics = plain.split(SEPARATOR).map((part) => TOPICS.get(part));
  if (topics.includes(undefined)) return 'unusual';
  return new Set(topics).size > 1 ? 'combined' : null;
}

export function isReferencesTitle(title: string): boolean {
  return REFERENCES.test(simplify(title)) || offersReferences(title);
}

/** El renglón suelto «Referencias a pedido», que se escribe en lugar de la sección. */
export function offersReferences(text: string): boolean {
  return text.split('\n').some((line) => OFFERS.some((pattern) => pattern.test(simplify(line))));
}

function simplify(title: string): string {
  return title
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
}
