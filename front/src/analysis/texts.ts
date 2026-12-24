import type { CvLocation, Finding, FindingCode, ParsingCheck } from '@/api/client';

/** `met` se lee cuando el chequeo está bien, y también en los que garantiza el template. */
export const CHECK_TEXTS: Record<ParsingCheck, { title: string; met: string }> = {
  contact: {
    title: 'Email y teléfono',
    met: 'Están los dos, con un formato válido.',
  },
  section_titles: { title: 'Títulos de sección', met: 'Todos son títulos habituales.' },
  jobs: { title: 'Datos de cada puesto', met: 'Todos tienen título, empresa y fechas con mes y año.' },
  plain_text: { title: 'Caracteres del texto', met: 'No hay emojis, símbolos raros ni letras separadas por espacios.' },
  no_references: { title: 'Referencias', met: 'No encontramos referencias en el CV.' },
  text_layer: { title: 'Texto seleccionable', met: 'El PDF lleva el texto, no una imagen del CV.' },
  file_size: { title: 'Peso del archivo', met: 'El PDF no pasa los 2,5 MB que Greenhouse puede leer.' },
  contact_in_body: {
    title: 'Lugar de los datos de contacto',
    met: 'Van en el cuerpo del CV, no en un encabezado, un pie ni un cuadro de texto.',
  },
  single_column: { title: 'Una sola columna', met: 'No hay tablas ni columnas que mezclen el orden del texto.' },
  date_format: {
    title: 'Formato de las fechas',
    met: 'El rango va en un solo renglón, y el mes se abrevia siempre igual.',
  },
  no_graphics: { title: 'Sin gráficos', met: 'No hay fotos, íconos ni barras de skills.' },
};

const isStart = ({ field }: Finding) => field.endsWith('.start');
const HABITUAL_TITLES = 'como «Voluntariado» o «Publicaciones»';

/** Qué está mal y qué hacer. */
const FINDING_TEXTS: Record<FindingCode, { problem: string | ((finding: Finding) => string); fix: string }> = {
  email_missing: { problem: 'Falta el email.', fix: 'Agregalo en los datos de contacto.' },
  email_invalid: { problem: 'El email no tiene un formato válido.', fix: 'Revisá que esté completo.' },
  email_repeated: { problem: 'Hay un email fuera de su campo.', fix: 'Dejá uno solo, en el campo Email.' },
  phone_missing: { problem: 'Falta el teléfono.', fix: 'Agregalo en los datos de contacto.' },
  phone_invalid: { problem: 'El teléfono no tiene un formato válido.', fix: 'Revisá que esté completo.' },
  phone_repeated: {
    problem: ({ field }) =>
      field === 'content.contact.phone' ? 'Hay más de un teléfono en el campo.' : 'Hay un teléfono fuera de su campo.',
    fix: 'Dejá uno solo, en el campo Teléfono.',
  },
  section_title_missing: {
    problem: 'Una sección no tiene título, y así no sale en el CV.',
    fix: `Ponele uno habitual, ${HABITUAL_TITLES}.`,
  },
  section_title_combined: {
    problem: 'El título junta más de un tema.',
    fix: 'Separá cada tema en su propia sección.',
  },
  section_title_unusual: {
    problem: 'El título de la sección no es habitual.',
    fix: `Cambialo por uno que lo sea, ${HABITUAL_TITLES}.`,
  },
  role_missing: { problem: 'Falta el título del puesto.', fix: 'Completalo con el nombre del cargo.' },
  company_missing: { problem: 'Falta la empresa.', fix: 'Completala con el nombre de la empresa u organización.' },
  start_missing: { problem: 'Falta la fecha de inicio.', fix: 'Completala con mes y año.' },
  end_missing: {
    problem: 'Falta la fecha de fin.',
    fix: 'Completala con mes y año. Si seguís ahí, marcá «Trabajo actual».',
  },
  month_missing: {
    problem: (finding) => `La fecha de ${isStart(finding) ? 'inicio' : 'fin'} tiene solo el año.`,
    fix: 'Agregale el mes.',
  },
  date_invalid: {
    problem: (finding) => `La fecha de ${isStart(finding) ? 'inicio' : 'fin'} no es posible.`,
    fix: 'Revisá el año.',
  },
  dates_inverted: { problem: 'La fecha de fin es anterior a la de inicio.', fix: 'Revisá las dos fechas.' },
  current_not_started: {
    problem: 'Está marcado como trabajo actual y empieza en el futuro.',
    fix: 'Revisá la fecha de inicio, o desmarcá «Trabajo actual».',
  },
  odd_characters: {
    problem: ({ excerpt }) => `Hay caracteres que no todos los programas reconocen: «${excerpt}».`,
    fix: 'Borralos o reemplazalos por palabras.',
  },
  spaced_letters: {
    problem: ({ excerpt }) => `Hay letras separadas por espacios: «${excerpt}».`,
    fix: 'Escribí la palabra sin espacios.',
  },
  references: { problem: 'El CV ofrece o incluye referencias.', fix: 'Borralas: un CV no las necesita.' },
};

export function findingText(finding: Finding): { problem: string; fix: string } {
  const { problem, fix } = FINDING_TEXTS[finding.code];
  return { problem: typeof problem === 'string' ? problem : problem(finding), fix };
}

/** Los títulos del editor de CV. */
const SECTIONS: Record<string, string> = {
  contact: 'Contacto',
  summary: 'Resumen',
  experience: 'Experiencia',
  education: 'Educación',
  projects: 'Proyectos',
  skills: 'Skills',
  languages: 'Idiomas',
  certifications: 'Certificaciones',
  customSections: 'Sección',
};

/** «Experiencia: Desarrolladora backend · Almendra Software», o «Experiencia 2» si no tiene nombre. */
export function locationText(location: CvLocation): string {
  const { section, number } = partsOf(location);
  const title = SECTIONS[section] ?? 'CV';
  if (location.name) return `${title}: ${location.name}`;
  if (section === 'customSections') return `${title} sin título (${number})`;
  return number ? `${title} ${number}` : title;
}

/** Los campos de un elemento, como los llama el editor. */
const FIELDS: Record<string, string> = {
  fullName: 'nombre completo',
  headline: 'título',
  email: 'email',
  phone: 'teléfono',
  location: 'ubicación',
  role: 'título del puesto',
  company: 'empresa',
  degree: 'título o carrera',
  institution: 'institución',
  area: 'área',
  technologies: 'tecnologías',
  language: 'idioma',
  level: 'nivel',
  issuer: 'emitida por',
  date: 'fecha de emisión',
  title: 'título',
  subtitle: 'organización, evento o medio',
  dates: 'fechas',
  'dates.start': 'fecha de inicio',
  'dates.end': 'fecha de fin',
  label: 'nombre',
  name: 'nombre',
  url: 'link',
};
/** Las listas de adentro de un elemento, y el campo que se edita directo en cada uno. */
const LISTS: Record<string, { noun: string; own?: string }> = {
  bullets: { noun: 'bullet', own: 'text' },
  links: { noun: 'link', own: 'url' },
  skills: { noun: 'skill', own: 'name' },
  items: { noun: 'elemento' },
};

/** `['bullets', '1', 'text']` → `['bullet 2']`. */
function fieldTexts([key = '', index, ...rest]: string[]): string[] {
  const list = LISTS[key];
  if (list && index) return [`${list.noun} ${Number(index) + 1}`, ...(rest[0] === list.own ? [] : fieldTexts(rest))];
  const text = FIELDS[index ? `${key}.${index}` : key] ?? FIELDS[key];
  return text ? [text] : [];
}

function partsOf({ field }: CvLocation) {
  const [, section = '', ...path] = field.split('.');
  const isItem = /^\d+$/.test(path[0] ?? '');
  return { section, number: isItem ? Number(path[0]) + 1 : null, fields: fieldTexts(isItem ? path.slice(1) : path) };
}

/** «Experiencia: Desarrolladora backend · Almendra Software, fecha de fin». */
export const fieldLinkText = (location: CvLocation) => [locationText(location), ...partsOf(location).fields].join(', ');

/** El puesto no tiene nada mal: el link dice para qué es. */
export function gapLinkText(location: CvLocation): string {
  const { number, fields } = partsOf(location);
  return `Revisar la ${fields.join(', ')} ${location.name ? `de ${location.name}` : `del puesto ${number}`}`;
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** «2 años y 4 meses», «8 meses», «0 años». */
export function durationText(months: number): string {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const parts = [
    ...(years > 0 || months === 0 ? [plural(years, 'año', 'años')] : []),
    ...(rest > 0 ? [plural(rest, 'mes', 'meses')] : []),
  ];
  return parts.join(' y ');
}

export const uncountedText = (jobs: number) =>
  jobs === 1
    ? 'Hay un puesto que no se suma porque sus fechas están incompletas o no son válidas.'
    : `Hay ${jobs} puestos que no se suman porque sus fechas están incompletas o no son válidas.`;

export const notStartedText = (jobs: number) =>
  jobs === 1
    ? 'Hay un puesto que todavía no empezó y no se suma.'
    : `Hay ${jobs} puestos que todavía no empezaron y no se suman.`;
