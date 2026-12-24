import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MetricsService } from '../src/metrics/index.js';
import { startAsNewAccount, type AccountApp } from './accounts.js';

const UUID = /^[0-9a-f-]{36}$/;

const spanish = {
  company: 'Nubix Pagos',
  role: 'Backend junior',
  text: 'Buscamos una persona para el equipo de pagos.\n\nRequisitos: Node y SQL.',
  location: 'Córdoba, Argentina',
  publishedOn: '2026-12-01',
};
const english = {
  company: 'Acme',
  role: 'Backend engineer',
  text: 'We are looking for an engineer to join our payments team.',
};

let account: AccountApp;
const api = (of: AccountApp = account) => request(of.app.getHttpServer());

async function create(body: object = spanish): Promise<string> {
  return (await api().post('/api/job-postings').send(body).expect(201)).body.id;
}

beforeEach(async () => {
  account = await startAsNewAccount();
});

afterEach(async () => {
  await account.app.close();
});

describe('Ofertas', () => {
  it('guarda la oferta con su texto original, la fecha de carga y el idioma detectado', async () => {
    const { body } = await api().post('/api/job-postings').send(spanish).expect(201);

    expect(body).toEqual({
      ...spanish,
      id: expect.stringMatching(UUID),
      language: 'es',
      createdAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T.*Z$/),
    });
    expect((await api().get(`/api/job-postings/${body.id}`).expect(200)).body).toEqual(body);
  });

  it('funciona en inglés, sin lugar y sin fecha de publicación', async () => {
    const { body } = await api().post('/api/job-postings').send(english).expect(201);

    expect(body).toMatchObject({ language: 'en', location: null, publishedOn: null });
  });

  it('un lugar en blanco es una oferta sin lugar', async () => {
    const { body } = await api()
      .post('/api/job-postings')
      .send({ ...spanish, location: '  ' })
      .expect(201);

    expect(body.location).toBeNull();
  });

  it('el idioma elegido por el usuario gana sobre el detectado', async () => {
    const { body } = await api()
      .post('/api/job-postings')
      .send({ ...english, language: 'es' })
      .expect(201);

    expect(body.language).toBe('es');
  });

  it('guarda el HTML del texto tal cual', async () => {
    const text = '<script>alert(1)</script> & <b>Node</b>';
    const id = await create({ ...spanish, text });

    expect((await api().get(`/api/job-postings/${id}`)).body.text).toBe(text);
  });

  it('lista de la última cargada a la primera, sin el texto', async () => {
    const first = await create();
    const second = await create(english);

    const { body } = await api().get('/api/job-postings').expect(200);

    expect(body.map((item: { id: string }) => item.id)).toEqual([second, first]);
    expect(body[0]).not.toHaveProperty('text');
  });

  it('corrige los datos, y el texto y la fecha de carga no cambian', async () => {
    const before = (await api().post('/api/job-postings').send(spanish)).body;
    const changes = {
      company: 'Nubix',
      role: 'Backend semi senior',
      location: 'Remoto',
      publishedOn: null,
      language: 'en',
    };

    const { body } = await api().patch(`/api/job-postings/${before.id}`).send(changes).expect(200);

    expect(body).toEqual({ ...before, ...changes });
    expect((await api().get(`/api/job-postings/${before.id}`)).body).toEqual(body);
  });

  it('borra una oferta', async () => {
    const id = await create();

    await api().delete(`/api/job-postings/${id}`).expect(204);

    await api().get(`/api/job-postings/${id}`).expect(404);
    expect((await api().get('/api/job-postings')).body).toEqual([]);
  });

  it('cargar una oferta registra el evento de la métrica 1; editarla y borrarla no lo cambian', async () => {
    const id = await create();
    await api()
      .patch(`/api/job-postings/${id}`)
      .send({ company: 'Nubix', role: 'Backend', location: null, publishedOn: null, language: 'es' })
      .expect(200);
    await api().delete(`/api/job-postings/${id}`).expect(204);

    expect(await account.app.get(MetricsService).list(account.accountId)).toEqual([
      { type: 'job_posting.loaded', jobPostingId: id, data: {}, occurredAt: expect.any(Date) },
    ]);
  });
});

describe('Validación de una oferta', () => {
  it.each([
    ['sin empresa', { company: undefined }, 'company', 'required'],
    ['con la empresa en blanco', { company: '   ' }, 'company', 'required'],
    ['sin puesto', { role: '' }, 'role', 'required'],
    ['sin texto', { text: ' \n ' }, 'text', 'required'],
    ['con un texto más largo que el máximo', { text: 'a'.repeat(50_001) }, 'text', 'too_long'],
    ['con un lugar más largo que el máximo', { location: 'a'.repeat(201) }, 'location', 'too_long'],
    ['con una fecha que no existe', { publishedOn: '2026-02-30' }, 'publishedOn', 'invalid'],
    ['con una fecha con hora', { publishedOn: '2026-02-20T10:00:00Z' }, 'publishedOn', 'invalid'],
    ['con un idioma no soportado', { language: 'pt' }, 'language', 'invalid'],
  ])('%s responde 400 y no guarda', async (_, change, field, code) => {
    const { body } = await api()
      .post('/api/job-postings')
      .send({ ...spanish, ...change })
      .expect(400);

    expect(body).toMatchObject({ code: 'validation_failed', errors: [{ field, code }] });
    expect((await api().get('/api/job-postings')).body).toEqual([]);
  });

  it('acepta un texto del largo máximo y descarta caracteres nulos', async () => {
    await create({ ...spanish, text: 'á'.repeat(50_000) });
    const id = await create({ ...spanish, text: 'Node\u0000 y SQL' });

    expect((await api().get(`/api/job-postings/${id}`)).body.text).toBe('Node y SQL');
  });

  it('al editar, un dato que falta no cambia: una pestaña vieja no revierte lo que corrigió otra', async () => {
    const before = (await api().post('/api/job-postings').send(spanish)).body;

    await api().patch(`/api/job-postings/${before.id}`).send({ company: 'Nubix' }).expect(200);
    const { body } = await api().patch(`/api/job-postings/${before.id}`).send({ location: 'Rosario' }).expect(200);

    expect(body).toEqual({ ...before, company: 'Nubix', location: 'Rosario' });
  });

  it.each([
    ['company', null, 'required'],
    ['role', '  ', 'required'],
    ['language', null, 'invalid'],
    ['publishedOn', '2026-02-30', 'invalid'],
    ['text', 'Otro texto', 'unknown'],
  ])('al editar, «%s» con %j es un error y no cambia nada', async (field, value, code) => {
    const before = (await api().post('/api/job-postings').send(spanish)).body;

    const { body } = await api()
      .patch(`/api/job-postings/${before.id}`)
      .send({ location: 'Rosario', [field]: value })
      .expect(400);

    expect(body.errors).toMatchObject([{ field, code }]);
    expect((await api().get(`/api/job-postings/${before.id}`)).body).toEqual(before);
  });
});

describe('Una oferta de otra cuenta', () => {
  let other: AccountApp;

  beforeEach(async () => {
    other = await startAsNewAccount();
  });

  afterEach(async () => {
    await other.app.close();
  });

  it('no aparece en la lista, y leerla, editarla o borrarla responde 404', async () => {
    const id = await create();
    const changes = { company: 'Otra', role: 'Otro', location: null, publishedOn: null, language: 'en' };

    expect((await api(other).get('/api/job-postings').expect(200)).body).toEqual([]);
    for (const attempt of [
      api(other).get(`/api/job-postings/${id}`),
      api(other).patch(`/api/job-postings/${id}`).send(changes),
      api(other).delete(`/api/job-postings/${id}`),
    ]) {
      expect((await attempt.expect(404)).body).toMatchObject({ code: 'not_found' });
    }
    expect((await api().get(`/api/job-postings/${id}`).expect(200)).body).toMatchObject(spanish);
  });

  it('un id que no es un uuid también responde 404', async () => {
    await api().get('/api/job-postings/nueva').expect(404);
  });
});
