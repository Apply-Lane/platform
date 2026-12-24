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

  it('una revisión más grande que las que guarda la base responde 400, no 500', async () => {
    const id = await create();

    const { body } = await save(id, { revision: 2 ** 31, content: sample() }).expect(400);

    expect(body).toMatchObject({ code: 'validation_failed', errors: [{ field: 'revision' }] });
    await save(id, { revision: 2 ** 31 - 1, content: sample() }).expect(409);
  });

  it.each<[string, (cv: Sample) => void, string]>([
    ['un puesto que es una lista', (cv) => (cv.experience = [[]]), 'content.experience'],
    ['un puesto adentro de otra lista', (cv) => (cv.experience = [cv.experience]), 'content.experience'],
    ['bullets en otra lista', (cv) => (cv.experience[0].bullets = [[]]), 'content.experience.0.bullets'],
    ['un estudio que es una lista', (cv) => (cv.education = [[]]), 'content.education'],
    ['un proyecto que es una lista', (cv) => (cv.projects = [[]]), 'content.projects'],
    ['un grupo de skills que es una lista', (cv) => (cv.skills = [cv.skills]), 'content.skills'],
    ['una skill que es una lista', (cv) => (cv.skills[0].skills = [[]]), 'content.skills.0.skills'],
    ['un idioma que es una lista', (cv) => (cv.languages = [[]]), 'content.languages'],
    ['una certificación que es una lista', (cv) => (cv.certifications = [[]]), 'content.certifications'],
    ['una sección que es una lista', (cv) => (cv.customSections = [[]]), 'content.customSections'],
    ['un link que es una lista', (cv) => (cv.contact.links = [cv.contact.links]), 'content.contact.links'],
    ['`email` en `null`', (cv) => (cv.contact.email = null), 'content.contact.email'],
    ['`phone` en `null`', (cv) => (cv.contact.phone = null), 'content.contact.phone'],
    ['`headline` en `null`', (cv) => (cv.contact.headline = null), 'content.contact.headline'],
    ['`location` en `null`', (cv) => (cv.contact.location = null), 'content.contact.location'],
    ['el link de un proyecto en `null`', (cv) => (cv.projects[0].url = null), 'content.projects.0.url'],
    ['las fechas de un proyecto en `null`', (cv) => (cv.projects[0].dates = null), 'content.projects.0.dates'],
    [
      'la fecha de una certificación en `null`',
      (cv) => (cv.certifications = [{ id: randomUUID(), name: 'CKAD', date: null }]),
      'content.certifications.0.date',
    ],
  ])('%s responde 400, no se guarda y el CV se sigue leyendo', async (_, mutate, field) => {
    const id = await create();
    const content = sample();
    mutate(content);

    const { body } = await save(id, { revision: 1, content }).expect(400);

    expect(body).toMatchObject({ code: 'validation_failed', errors: [{ field }] });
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

  it('un texto pegado desde un PDF se guarda sin ligaduras, guiones blandos ni tildes separadas', async () => {
    const id = await create();
    const content = sample();
    content.summary.text =
      'Programacio\u0301n: o\uFB01cina, \uFB00 \uFB02 \uFB03 \uFB04 \uFB05 \uFB06, Post\u00ADgre\u200BS\u2060Q\uFEFFL ';
    content.projects[0].technologies = ['Ku\u00ADbernetes'];
    // Lo que sí significa algo queda: el que une un emoji, el espacio que no corta, ² y ½.
    content.contact.headline = '👩\u200D💻 5\u00A0años, m² y ½';

    await save(id, { revision: 1, content }).expect(200);

    const saved = (await read(id)).content;
    expect(saved.summary.text).toBe('Programación: oficina, ff fl ffi ffl st st, PostgreSQL ');
    expect(saved.projects[0].technologies).toEqual(['Kubernetes']);
    expect(saved.contact.headline).toBe('👩\u200D💻 5\u00A0años, m² y ½');
  });

  it('el de otra cuenta responde 404 y no cambia', async () => {
    const id = await create();
    const other = await startAsNewAccount();

    await save(id, { revision: 1, content: sample() }, other).expect(404);

    await other.app.close();
    expect((await read(id)).revision).toBe(1);
  });
});

const read = async (id: string) => (await api().get(`/api/base-cvs/${id}`).expect(200)).body;
const listed = async () => (await api().get('/api/base-cvs').expect(200)).body;

/** Un CV base con todas las secciones: queda en la revisión 2. */
async function createFull(body: object = spanish): Promise<string> {
  const id = await create(body);
  await api().put(`/api/base-cvs/${id}/content`).send({ revision: 1, content: sample() }).expect(200);
  return id;
}

/** Reemplaza cada id por el lugar en el que aparece, y los devuelve aparte. */
function splitIds(content: object) {
  const ids: string[] = [];
  const rest = JSON.parse(JSON.stringify(content), (key, value) => (key === 'id' ? ids.push(value) : value));
  return { ids, rest };
}

describe('Duplicar un CV base', () => {
  const duplicate = (id: string, body: object = { ...spanish, name: 'Backend (duplicado)' }, of?: AccountApp) =>
    api(of).post(`/api/base-cvs/${id}/duplicate`).send(body);

  it('crea otro con el nombre y el idioma pedidos y todo el contenido, con ids nuevos', async () => {
    const id = await createFull();

    const { body } = await duplicate(id, { name: 'Backend (duplicado)', language: 'en' }).expect(201);

    expect(body).toEqual({
      id: expect.not.stringMatching(id),
      name: 'Backend (duplicado)',
      language: 'en',
      updatedAt: expect.any(String),
    });
    const copy = await read(body.id);
    expect(copy).toMatchObject({ ...body, revision: 1 });
    const [before, after] = [splitIds((await read(id)).content), splitIds(copy.content)];
    expect(after.rest).toEqual(before.rest);
    expect(after.ids).toHaveLength(before.ids.length);
    expect(new Set([...before.ids, ...after.ids]).size).toBe(before.ids.length * 2);
  });

  it('editar el duplicado no cambia el original, y al revés', async () => {
    const id = await createFull();
    const copyId = (await duplicate(id).expect(201)).body.id;
    const save = (of: string, revision: number, fullName: string) =>
      api()
        .put(`/api/base-cvs/${of}/content`)
        .send({ revision, content: { ...sample(), contact: { fullName, links: [] } } })
        .expect(200);

    await save(copyId, 1, 'En el duplicado');
    expect((await read(id)).content).toEqual(sample());
    await save(id, 2, 'En el original');

    expect((await read(copyId)).content.contact.fullName).toBe('En el duplicado');
  });

  it('sin nombre responde 400 en su campo y no crea nada', async () => {
    const id = await create();

    const { body } = await duplicate(id, { ...spanish, name: ' ' }).expect(400);

    expect(body.errors).toMatchObject([{ field: 'name', code: 'required' }]);
    expect(await listed()).toHaveLength(1);
  });

  it('uno que no existe, una versión de CV o el de otra cuenta responden 404 y no crean nada', async () => {
    const id = await create();
    const other = await startAsNewAccount();

    await duplicate(id, spanish, other).expect(404);
    expect((await api(other).get('/api/base-cvs')).body).toEqual([]);
    await other.app.close();
    await duplicate(randomUUID()).expect(404);
    await prisma().cv.update({ where: { id }, data: { kind: 'VERSION' } });
    await duplicate(id).expect(404);

    expect(await listed()).toEqual([]);
  });
});

describe('Cambiar el nombre y el idioma de un CV base', () => {
  const update = (id: string, body: object, of?: AccountApp) => api(of).patch(`/api/base-cvs/${id}`).send(body);

  it('cambiar el nombre no toca el contenido ni la revisión', async () => {
    const id = await createFull();

    const { body } = await update(id, { name: '  Backend semi senior ', language: 'es' }).expect(200);

    expect(body).toEqual({ id, name: 'Backend semi senior', language: 'es', updatedAt: expect.any(String) });
    expect(await listed()).toEqual([body]);
    expect(await read(id)).toMatchObject({ ...body, revision: 2, content: sample() });
  });

  it('cambiar el idioma sube la revisión: con la anterior ya no se guarda', async () => {
    const id = await createFull();

    await update(id, { ...spanish, language: 'en' }).expect(200);

    expect(await read(id)).toMatchObject({ name: spanish.name, language: 'en', revision: 3, content: sample() });
    const stale = { revision: 2, content: { ...sample(), summary: null } };
    expect((await api().put(`/api/base-cvs/${id}/content`).send(stale).expect(409)).body.code).toBe('conflict');
  });

  it('cambia solo lo que se manda: lo demás queda como está, aunque lo haya cambiado otra pestaña', async () => {
    const id = await create();
    await update(id, { language: 'en' }).expect(200);

    const renamed = await update(id, { name: 'Backend senior' }).expect(200);
    expect(renamed.body).toMatchObject({ name: 'Backend senior', language: 'en' });

    const translated = await update(id, { language: 'es' }).expect(200);
    expect(translated.body).toMatchObject({ name: 'Backend senior', language: 'es' });
  });

  it('sin nada nuevo responde el CV igual, y no cuenta como una edición', async () => {
    const id = await create();
    const [before] = await listed();

    for (const body of [{}, spanish]) {
      expect((await update(id, body).expect(200)).body).toEqual(before);
    }
  });

  it.each(['name', 'language'])('`%s` se puede omitir, pero no mandar en `null`', async (field) => {
    const id = await create();

    const { body } = await update(id, { [field]: null }).expect(400);

    expect(body.errors).toMatchObject([{ field }]);
  });

  it('un guardado repetido no pasa por alto que en el medio cambió el idioma', async () => {
    const id = await createFull();
    await update(id, { ...spanish, language: 'en' }).expect(200);

    const { body } = await api()
      .put(`/api/base-cvs/${id}/content`)
      .send({ revision: 1, content: sample() })
      .expect(409);

    expect(body.code).toBe('conflict');
  });

  it('dos cambios de idioma iguales a la vez suben la revisión una sola vez', async () => {
    const id = await createFull();

    await Promise.all([1, 2, 3].map(() => update(id, { ...spanish, language: 'en' }).expect(200)));

    expect((await read(id)).revision).toBe(3);
  });

  it.each([
    ['con el nombre vacío', { name: '  ' }, 'name', 'required'],
    ['con un idioma no soportado', { language: 'pt' }, 'language', 'invalid'],
  ])('%s responde 400 en su campo y no cambia nada', async (_, change, field, code) => {
    const id = await create();

    const { body } = await update(id, { name: 'Otro', language: 'en', ...change }).expect(400);

    expect(body).toMatchObject({ code: 'validation_failed', errors: [{ field, code }] });
    expect(await read(id)).toMatchObject({ ...spanish, revision: 1 });
  });

  it('uno que no existe, una versión de CV o el de otra cuenta responden 404 y no cambian', async () => {
    const id = await create();
    const other = await startAsNewAccount();

    await update(id, english, other).expect(404);
    await other.app.close();
    await update(randomUUID(), english).expect(404);
    expect(await read(id)).toMatchObject({ ...spanish, revision: 1 });
    await prisma().cv.update({ where: { id }, data: { kind: 'VERSION' } });
    await update(id, english).expect(404);

    expect(await prisma().cv.findUniqueOrThrow({ where: { id } })).toMatchObject(spanish);
  });
});

describe('Borrar un CV base', () => {
  const remove = (id: string, of?: AccountApp) => api(of).delete(`/api/base-cvs/${id}`);

  it('desaparece de la lista y ya no se abre ni se guarda; los demás quedan', async () => {
    const id = await createFull();
    const kept = await create(english);

    await remove(id).expect(204);

    expect((await listed()).map((cv: { id: string }) => cv.id)).toEqual([kept]);
    await api().get(`/api/base-cvs/${id}`).expect(404);
    await api().put(`/api/base-cvs/${id}/content`).send({ revision: 2, content: sample() }).expect(404);
    await remove(id).expect(404);
  });

  it('una versión de CV o el de otra cuenta responden 404 y siguen ahí', async () => {
    const id = await create();
    const other = await startAsNewAccount();

    await remove(id, other).expect(404);
    await other.app.close();
    expect(await listed()).toHaveLength(1);
    await prisma().cv.update({ where: { id }, data: { kind: 'VERSION' } });
    await remove(id).expect(404);

    expect(await prisma().cv.count({ where: { id } })).toBe(1);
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
