import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/prisma/index.js';
import { startAsNewAccount, type AccountApp } from './accounts.js';

const spanish = { name: 'Backend en español', language: 'es' };
const english = { name: 'Backend in English', language: 'en' };

const sample = () => JSON.parse(readFileSync(new URL('./fixtures/cv/cv-es.json', import.meta.url), 'utf8'));

type Sample = ReturnType<typeof sample>;

let account: AccountApp;
const api = (of: AccountApp = account) => request(of.app.getHttpServer());

const prisma = () => account.app.get(PrismaService);

async function create(body: object = spanish): Promise<string> {
  return (await api().post('/api/base-cvs').send(body).expect(201)).body.id;
}

beforeEach(async () => {
  account = await startAsNewAccount();
});

afterEach(async () => {
  await account.app.close();
});

describe('CVs base', () => {
  it('crea un CV base vacío, con la versión del esquema y la primera revisión', async () => {
    const { body } = await api().post('/api/base-cvs').send(spanish).expect(201);

    expect(body).toEqual({
      ...spanish,
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      updatedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T.*Z$/),
      revision: 1,
      warnings: [],
      content: {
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
      },
    });
    expect((await api().get(`/api/base-cvs/${body.id}`).expect(200)).body).toEqual(body);
  });

  it('lista del último editado al primero, sin el contenido', async () => {
    const edited = await create();
    const untouched = await create(english);
    const updatedAt = new Date(Date.now() + 60_000);
    await prisma().cv.update({ where: { id: edited }, data: { updatedAt } });

    const { body } = await api().get('/api/base-cvs').expect(200);

    expect(body).toEqual([
      { id: edited, ...spanish, updatedAt: updatedAt.toISOString() },
      { id: untouched, ...english, updatedAt: expect.any(String) },
    ]);
  });

  it('guarda con qué versión del esquema se escribió el contenido', async () => {
    const id = await create();

    expect(await prisma().cv.findUniqueOrThrow({ where: { id } })).toMatchObject({ schemaVersion: 1, revision: 1 });
  });

  it('una versión de CV no es un CV base: no se lista ni se abre como tal', async () => {
    const id = await create();
    await prisma().cv.update({ where: { id }, data: { kind: 'VERSION' } });

    expect((await api().get('/api/base-cvs').expect(200)).body).toEqual([]);
    await api().get(`/api/base-cvs/${id}`).expect(404);
  });

  it('se pueden crear varios, también con el mismo nombre', async () => {
    for (let i = 0; i < 12; i++) await create();

    expect((await api().get('/api/base-cvs')).body).toHaveLength(12);
  });

  it('recorta los espacios del nombre', async () => {
    const id = await create({ ...spanish, name: '  Datos  ' });

    expect((await api().get(`/api/base-cvs/${id}`)).body.name).toBe('Datos');
  });
});

describe('Validación de un CV base', () => {
  it.each([
    ['sin nombre', { name: undefined }, 'name', 'required'],
    ['con el nombre en blanco', { name: '   ' }, 'name', 'required'],
    ['con un nombre de caracteres invisibles', { name: '\u200b\u2060' }, 'name', 'required'],
    ['con un nombre más largo que el máximo', { name: 'a'.repeat(201) }, 'name', 'too_long'],
    ['sin idioma', { language: undefined }, 'language', 'required'],
    ['con un idioma no soportado', { language: 'pt' }, 'language', 'invalid'],
  ])('%s responde 400 y no crea nada', async (_, change, field, code) => {
    const { body } = await api()
      .post('/api/base-cvs')
      .send({ ...spanish, ...change })
      .expect(400);

    expect(body).toMatchObject({ code: 'validation_failed', errors: [{ field, code }] });
    expect((await api().get('/api/base-cvs')).body).toEqual([]);
  });
});

describe('Guardar el contenido de un CV base', () => {
  const save = (id: string, body: object, of: AccountApp = account) =>
    api(of).put(`/api/base-cvs/${id}/content`).send(body);
  const read = async (id: string) => (await api().get(`/api/base-cvs/${id}`).expect(200)).body;

  it('guarda el documento entero, sube la revisión y al reabrirlo está todo', async () => {
    const id = await create();

    const { body } = await save(id, { revision: 1, content: sample() }).expect(200);

    expect(body).toEqual({ revision: 2, updatedAt: expect.any(String), warnings: [] });
    expect(await read(id)).toMatchObject({ revision: 2, updatedAt: body.updatedAt, content: sample() });
  });

  it('con una revisión vieja responde 409 y no pisa lo guardado', async () => {
    const id = await create();
    await save(id, { revision: 1, content: sample() }).expect(200);
    const other = { ...sample(), summary: null };

    const { body } = await save(id, { revision: 1, content: other }).expect(409);

    expect(body.code).toBe('conflict');
    expect(await read(id)).toMatchObject({ revision: 2, content: sample() });
  });

  it('dos guardados a la vez con la misma revisión: entra uno solo', async () => {
    const id = await create();
    const versions = ['Ana', 'Bruno'].map((fullName) => ({ ...sample(), contact: { fullName, links: [] } }));

    const responses = await Promise.all(versions.map((content) => save(id, { revision: 1, content })));

    expect(responses.map(({ status }) => status).sort()).toEqual([200, 409]);
    const saved = versions[responses.findIndex(({ status }) => status === 200)];
    expect(await read(id)).toMatchObject({ revision: 2, content: saved });
  });

  it('repetir un guardado cuya respuesta se perdió no es un conflicto', async () => {
    const id = await create();
    await save(id, { revision: 1, content: sample() }).expect(200);

    const { body } = await save(id, { revision: 1, content: sample() }).expect(200);

    expect(body.revision).toBe(2);
    expect((await read(id)).revision).toBe(2);
  });

  it('un email, un teléfono o un link con formato inválido se guarda igual y se avisa, también al leerlo', async () => {
    const id = await create();
    const content = sample();
    content.contact.email = 'ana.ejemplo@';
    content.contact.phone = 'llamame';
    content.contact.links[1].url = 'javascript:alert(1)';

    const { body } = await save(id, { revision: 1, content }).expect(200);

    expect(body.warnings).toEqual(
      ['content.contact.email', 'content.contact.phone', 'content.contact.links.1.url'].map((field) => ({
        field,
        code: 'invalid',
        detail: 'El valor no es válido.',
      })),
    );
    expect(await read(id)).toMatchObject({ content, warnings: body.warnings });
  });

  it('lo que le falta a un puesto y un fin anterior al inicio se guardan igual y se avisan', async () => {
    const id = await create();
    const content = sample();
    const [first, second, third, fourth] = content.experience;
    Object.assign(first, { role: ' ', company: '' });
    first.dates.start = null;
    second.dates = { start: '2024-03', end: '2024-02', current: false };
    third.dates = { start: '2024', end: '2023-12', current: false };
    // No se sabe si es anterior: puede ser más tarde ese mismo año.
    fourth.dates = { start: '2024-03', end: '2024', current: false };

    const { body } = await save(id, { revision: 1, content }).expect(200);

    expect(body.warnings.map(({ field, code }: { field: string; code: string }) => [field, code])).toEqual([
      ['content.experience.0.role', 'required'],
      ['content.experience.0.company', 'required'],
      ['content.experience.0.dates.start', 'required'],
      ['content.experience.1.dates', 'invalid'],
      ['content.experience.2.dates', 'invalid'],
    ]);
    expect(await read(id)).toMatchObject({ content, warnings: body.warnings });
  });

  it('en las demás secciones avisa lo que falta, los links y las fechas, y no lo que es opcional', async () => {
    const id = await create();
    const content = sample();
    const noDates = { start: null, end: null, current: false };
    const emptyProject = { name: '', technologies: [], bullets: [] };
    content.education = [
      { id: randomUUID(), degree: '', institution: ' ', dates: noDates, bullets: [] },
      {
        id: randomUUID(),
        degree: 'Ingeniería',
        institution: 'Universidad',
        dates: { start: '2021', end: '2020', current: false },
        bullets: [],
      },
    ];
    content.projects = [
      { ...emptyProject, id: randomUUID(), url: 'http://example.com' },
      { ...emptyProject, id: randomUUID(), name: 'Turnero', dates: { start: '0000', end: null, current: true } },
    ];
    content.skills = [{ id: randomUUID(), name: '', skills: [{ id: randomUUID(), name: '' }] }];
    content.languages = [{ id: randomUUID(), language: '', level: '' }];
    content.certifications = [
      { id: randomUUID(), name: '', date: '9999', url: 'mi certificado' },
      { id: randomUUID(), name: 'CKAD' },
    ];
    content.customSections = [
      { id: randomUUID(), title: 'Premios', items: [] },
      {
        id: randomUUID(),
        title: ' ',
        items: [
          { id: randomUUID(), title: 'Hackatón', bullets: [] },
          { id: randomUUID(), title: '', dates: { start: '2021', end: '2020', current: false }, bullets: [] },
        ],
      },
    ];

    const { body } = await save(id, { revision: 1, content }).expect(200);

    expect(body.warnings.map(({ field, code }: { field: string; code: string }) => [field, code])).toEqual([
      ['content.education.0.degree', 'required'],
      ['content.education.0.institution', 'required'],
      ['content.education.1.dates', 'invalid'],
      ['content.projects.0.name', 'required'],
      ['content.projects.0.url', 'invalid'],
      ['content.projects.1.dates.start', 'invalid'],
      ['content.languages.0.language', 'required'],
      ['content.languages.0.level', 'required'],
      ['content.certifications.0.name', 'required'],
      ['content.certifications.0.date', 'invalid'],
      ['content.certifications.0.url', 'invalid'],
      ['content.customSections.1.title', 'required'],
      ['content.customSections.1.items.1.title', 'required'],
      ['content.customSections.1.items.1.dates', 'invalid'],
    ]);
    expect(await read(id)).toMatchObject({ content, warnings: body.warnings });
  });

  it('un año imposible se guarda igual y se avisa en su fecha', async () => {
    const id = await create();
    const content = sample();
    const nextDecade = new Date().getFullYear() + 10;
    const [first, second, third, fourth] = content.experience;
    first.dates = { start: '0000', end: '9999-12', current: false };
    second.dates = { start: '1899-12', end: null, current: true };
    third.dates = { start: '2024', end: String(nextDecade + 1), current: false };
    fourth.dates = { start: '1900', end: String(nextDecade), current: false };

    const { body } = await save(id, { revision: 1, content }).expect(200);

    expect(body.warnings.map(({ field, code }: { field: string; code: string }) => [field, code])).toEqual([
      ['content.experience.0.dates.start', 'invalid'],
      ['content.experience.0.dates.end', 'invalid'],
      ['content.experience.1.dates.start', 'invalid'],
      ['content.experience.2.dates.end', 'invalid'],
    ]);
  });

  it.each([
    ['un campo que el esquema no tiene', (cv: Sample) => (cv.contact.age = 30), 'content.contact.age', 'unknown'],
    ['un resumen larguísimo', (cv: Sample) => (cv.summary.text = 'a'.repeat(2001)), 'content.summary.text', 'too_long'],
    ['un id repetido', (cv: Sample) => (cv.contact.links[1].id = cv.summary.id), 'content.summary.id', 'invalid'],
  ])('%s responde 400 con el campo y no guarda nada', async (_, mutate, field, code) => {
    const id = await create();
    const content = sample();
    mutate(content);

    const { body } = await save(id, { revision: 1, content }).expect(400);

    expect(body).toMatchObject({ code: 'validation_failed', errors: [{ field, code }] });
    expect((await read(id)).revision).toBe(1);
  });

  it('un texto pegado con caracteres que PostgreSQL no acepta se guarda sin ellos y sin recortar espacios', async () => {
    const id = await create();
    const content = sample();
    content.contact.headline = 'Backend\u0000 ';
    content.summary.text = ' Uno\ud800 dos 🙂\n';
    content.projects[0].technologies = ['Kot\u0000lin', 'Ro\udc00om'];

    await save(id, { revision: 1, content }).expect(200);

    const saved = (await read(id)).content;
    expect(saved.contact.headline).toBe('Backend ');
    expect(saved.summary.text).toBe(' Uno dos 🙂\n');
    expect(saved.projects[0].technologies).toEqual(['Kotlin', 'Room']);
  });

  it('el de otra cuenta responde 404 y no cambia', async () => {
    const id = await create();
    const other = await startAsNewAccount();

    await save(id, { revision: 1, content: sample() }, other).expect(404);

    await other.app.close();
    expect((await read(id)).revision).toBe(1);
  });
});

describe('Un CV base de otra cuenta', () => {
  let other: AccountApp;

  beforeEach(async () => {
    other = await startAsNewAccount();
  });

  afterEach(async () => {
    await other.app.close();
  });

  it('no aparece en la lista y leerlo responde 404', async () => {
    const id = await create();

    expect((await api(other).get('/api/base-cvs').expect(200)).body).toEqual([]);
    expect((await api(other).get(`/api/base-cvs/${id}`).expect(404)).body).toMatchObject({ code: 'not_found' });
  });

  it('un id que no es un uuid también responde 404', async () => {
    await api().get('/api/base-cvs/nuevo').expect(404);
  });
});
