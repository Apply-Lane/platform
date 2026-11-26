import { readFileSync } from 'node:fs';
import { validateCvContent } from './cv-content.js';

const sample = (name: string) =>
  JSON.parse(readFileSync(new URL(`../../test/fixtures/cv/${name}.json`, import.meta.url), 'utf8'));
type Sample = ReturnType<typeof sample>;

describe('Esquema del contenido del CV', () => {
  it.each(['cv-es', 'cv-en'])('el CV de ejemplo %s valida', (name) => {
    const result = validateCvContent(sample(name));

    expect(result.problems).toEqual([]);
    expect(result.content?.experience.length).toBeGreaterThan(0);
  });

  it('un CV recién creado, vacío, valida', () => {
    const empty = {
      schemaVersion: 1,
      contact: { fullName: '', links: [] },
      summary: null,
      experience: [],
      education: [],
      projects: [],
      skills: [],
      languages: [],
      certifications: [],
      customSections: [],
    };

    expect(validateCvContent(empty).problems).toEqual([]);
  });

  it.each([
    [
      'un campo que el esquema no tiene',
      (cv: Sample) => (cv.experience[0].salary = 1),
      'experience.0.salary',
      'unknown',
    ],
    [
      'un bullet sin id',
      (cv: Sample) => delete cv.experience[0].bullets[1].id,
      'experience.0.bullets.1.id',
      'required',
    ],
    [
      'un id que no es UUID',
      (cv: Sample) => (cv.skills[0].skills[0].id = 'skill-1'),
      'skills.0.skills.0.id',
      'invalid',
    ],
    [
      'una fecha con día',
      (cv: Sample) => (cv.experience[0].dates.start = '2024-03-01'),
      'experience.0.dates.start',
      'invalid',
    ],
    [
      'una fecha en texto libre',
      (cv: Sample) => (cv.education[0].dates.end = 'actualidad'),
      'education.0.dates.end',
      'invalid',
    ],
    ['otra versión del esquema', (cv: Sample) => (cv.schemaVersion = 2), 'schemaVersion', 'invalid'],
    ['un resumen que no es objeto', (cv: Sample) => (cv.summary = 'texto'), 'summary', 'invalid'],
    [
      'un bullet demasiado largo',
      (cv: Sample) => (cv.experience[0].bullets[0].text = 'x'.repeat(2001)),
      'experience.0.bullets.0.text',
      'too_long',
    ],
  ])('rechaza %s y nombra el campo', (_, mutate, field, code) => {
    const cv = sample('cv-es');
    mutate(cv);

    const result = validateCvContent(cv);

    expect(result.content).toBeUndefined();
    expect(result.problems).toContainEqual(expect.objectContaining({ field, code }));
  });

  it('rechaza un id repetido dentro del mismo CV y dice dónde estaba el primero', () => {
    const cv = sample('cv-es');
    cv.projects[0].bullets[0].id = cv.experience[2].bullets[1].id;

    const result = validateCvContent(cv);

    expect(result.problems).toEqual([
      {
        field: 'projects.0.bullets.0.id',
        code: 'invalid',
        detail: 'El id ya se usa en «experience.2.bullets.1.id».',
      },
    ]);
  });

  it('acepta el año solo en una fecha y un puesto actual sin fin', () => {
    const cv = sample('cv-en');
    cv.experience[0].dates = { start: '2025', end: null, current: true };

    expect(validateCvContent(cv).problems).toEqual([]);
  });
});
