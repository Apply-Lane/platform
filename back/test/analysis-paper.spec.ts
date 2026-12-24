import { randomUUID } from 'node:crypto';
import { analyzeCv } from '../src/analysis/analyze-cv.js';
import { isPrinted, type CvContentDto } from '../src/cv/index.js';
import { renderCvBody } from '../src/cv/template/index.js';

const TODAY = '2026-12-24';
const CVS = 400;
const LIST_SECTIONS = [
  'experience',
  'education',
  'projects',
  'skills',
  'languages',
  'certifications',
  'customSections',
] as const;

/** Un generador con semilla: si un CV falla, la próxima corrida arma el mismo. */
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let mixed = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** Un CV con muchas cosas a medio cargar. Cada texto es único y lleva un carácter que el análisis siempre marca. */
function randomCv(seed: number): { content: CvContentDto; texts: Map<string, string> } {
  const next = random(seed);
  const pick = <T>(...options: T[]): T => options[Math.floor(next() * options.length)];
  const list = <T>(item: () => T): T[] => Array.from({ length: pick(0, 1, 2) }, item);
  let count = 0;
  const text = (): string => pick('', ' ', '', `★${seed}x${++count}x`);
  const url = () => pick(undefined, '', 'https://', text());
  const id = () => randomUUID();
  // Sin inicio: todo puesto que sale en el papel es uno sin contar.
  const dates = () => ({ start: null, end: pick(null, null, '2020-01'), current: pick(false, false, true) });
  const bullets = () => list(() => ({ id: id(), text: text() }));

  const content: CvContentDto = {
    schemaVersion: 1,
    contact: {
      fullName: text(),
      headline: text(),
      email: text(),
      phone: text(),
      location: text(),
      links: list(() => ({ id: id(), label: text(), url: url() ?? '' })),
    },
    summary: pick(null, { id: id(), text: text() }),
    experience: list(() => ({
      id: id(),
      role: text(),
      company: text(),
      location: text(),
      dates: dates(),
      bullets: bullets(),
    })),
    education: list(() => ({
      id: id(),
      degree: text(),
      institution: text(),
      area: text(),
      dates: dates(),
      bullets: bullets(),
    })),
    projects: list(() => ({
      id: id(),
      name: text(),
      url: url(),
      dates: pick(undefined, dates()),
      technologies: list(text),
      bullets: bullets(),
    })),
    skills: list(() => ({ id: id(), name: text(), skills: list(() => ({ id: id(), name: text() })) })),
    languages: list(() => ({ id: id(), language: text(), level: text() })),
    certifications: list(() => ({
      id: id(),
      name: text(),
      issuer: text(),
      date: pick(undefined, undefined, '2020-01'),
      url: url(),
    })),
    customSections: list(() => ({
      id: id(),
      title: text(),
      items: list(() => ({
        id: id(),
        title: text(),
        subtitle: text(),
        dates: pick(undefined, dates()),
        bullets: bullets(),
      })),
    })),
  };
  return { content, texts: textsOf(content) };
}

/** Cada texto único, con su ruta. */
function textsOf(node: unknown, path = 'content', found = new Map<string, string>()): Map<string, string> {
  if (typeof node === 'string' && node.startsWith('★')) found.set(path, node);
  else if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) textsOf(value, `${path}.${key}`, found);
  }
  return found;
}

describe('El análisis revisa lo mismo que sale en el papel', () => {
  const cvs = Array.from({ length: CVS }, (_, seed) => ({ seed, ...randomCv(seed) }));
  const analyze = (content: CvContentDto) =>
    analyzeCv({ content, cvLanguage: 'es', jobPostingLanguage: 'es', today: TODAY });
  const findings = (content: CvContentDto, name: string) =>
    analyze(content)
      .parsing.checks.filter(({ check }) => check === name)
      .flatMap((check) => check.findings.map(({ field }) => field));

  it('los textos', () => {
    for (const { seed, content, texts } of cvs) {
      const paper = renderCvBody(content, 'es');
      const printed = [...texts].filter(([, text]) => paper.includes(text)).map(([path]) => path);

      expect(findings(content, 'plain_text').sort(), `CV ${seed}`).toEqual(printed.sort());
    }
  });

  it('los elementos', () => {
    for (const { seed, content } of cvs) {
      const paper = renderCvBody(content, 'es');
      for (const section of LIST_SECTIONS) {
        for (const item of content[section]) {
          // Una sección propia no lleva su `id` en el papel: la muestran sus elementos.
          const shown = 'items' in item ? item.items : [item];
          const printed = shown.some(({ id }) => paper.includes(`data-id="${id}"`));
          expect(isPrinted(section, item as never), `CV ${seed}, ${section} ${JSON.stringify(item)}`).toBe(printed);
        }
      }
    }
  });

  it('un elemento con cualquier dato cargado sale', () => {
    const loaded = /★|"2020-01"|true/;
    for (const { seed, content } of cvs) {
      for (const section of ['experience', 'education', 'projects', 'languages', 'certifications'] as const) {
        for (const item of content[section]) {
          const json = JSON.stringify(item);
          expect(isPrinted(section, item as never), `CV ${seed}, ${section} ${json}`).toBe(loaded.test(json));
        }
      }
    }
  });

  it('los puestos', () => {
    for (const { seed, content } of cvs) {
      const paper = renderCvBody(content, 'es');
      const printed = content.experience.filter(({ id }) => paper.includes(`data-id="${id}"`));

      const { uncountedJobs } = analyze(content).requirements.computed.experience;
      expect(uncountedJobs, `CV ${seed}`).toBe(printed.length);
    }
  });
});
