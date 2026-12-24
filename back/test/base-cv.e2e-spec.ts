import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { startAsNewAccount, type AccountApp } from './accounts.js';

const spanish = { name: 'Backend en español', language: 'es' };
const english = { name: 'Backend in English', language: 'en' };

let account: AccountApp;
const api = (of: AccountApp = account) => request(of.app.getHttpServer());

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
    const first = await create();
    const second = await create(english);

    const { body } = await api().get('/api/base-cvs').expect(200);

    expect(body).toEqual([
      { id: second, ...english, updatedAt: expect.any(String) },
      { id: first, ...spanish, updatedAt: expect.any(String) },
    ]);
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
