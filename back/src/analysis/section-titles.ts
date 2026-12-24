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
  'certificaciones, licencias, licencias y certificaciones, certifications, licenses, licenses and certifications',
  'cursos, capacitacion, capacitaciones, cursos y capacitaciones, formacion complementaria, courses, training',
  'publicaciones, articulos, libros, publications, articles, books',
  'charlas, conferencias, ponencias, presentaciones, charlas y conferencias, talks, conferences, speaking, presentations',
  'patentes, patents',
  'premios, reconocimientos, premios y reconocimientos, distinciones, logros, awards, honors, honors and awards, achievements',
  'voluntariado, voluntariados, trabajo voluntario, experiencia de voluntariado, volunteering, volunteer work, volunteer experience, community service',
  'intereses, intereses personales, hobbies, pasatiempos, interests',
  'asociaciones, afiliaciones, afiliaciones profesionales, membresias, associations, memberships, professional affiliations',
].flatMap((topic) => topic.split(', '));

const STANDARD = new Set(STANDARD_TITLES);
const SEPARATOR = /\s*[,/&+|·]\s*|\s+(?:y|e|and)\s+/;
/** «Referencias bibliográficas» es otra cosa. */
const REFERENCES =
  /^(?:referencias(?: (?:laborales|personales|profesionales|academicas|comerciales))?|(?:(?:professional|personal|work|academic) )?(?:references|referees))$/;
const REFERENCES_ON_REQUEST =
  /^(?:referencias|references)\b[^.]{0,40}\b(?:a pedido|a solicitud|bajo pedido|si se solicitan|(?:up)?on request)\b/;

export type SectionTitleProblem = 'missing' | 'combined' | 'unusual';

export function sectionTitleProblem(title: string): SectionTitleProblem | null {
  const plain = simplify(title);
  if (plain === '') return 'missing';
  if (STANDARD.has(plain)) return null;
  const topics = plain.split(SEPARATOR);
  return topics.length > 1 && topics.every((topic) => STANDARD.has(topic)) ? 'combined' : 'unusual';
}

export function isReferencesTitle(title: string): boolean {
  return REFERENCES.test(simplify(title)) || offersReferences(title);
}

/** El renglón suelto «Referencias a pedido», que se escribe en lugar de la sección. */
export function offersReferences(text: string): boolean {
  return text.split('\n').some((line) => REFERENCES_ON_REQUEST.test(simplify(line)));
}

function simplify(title: string): string {
  return title
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
}
