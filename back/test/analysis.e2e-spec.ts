import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { BaseCvService } from '../src/cv/index.js';
import { PrismaService } from '../src/prisma/index.js';
import { BASE_CVS } from '../src/sample-data/base-cvs.js';
import { JOB_POSTINGS } from '../src/sample-data/job-postings.js';
import { startAsNewAccount, type AccountApp } from './accounts.js';

const daysFromNow = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
const TODAY = daysFromNow(0);
const YESTERDAY = daysFromNow(-1);
const WITH_GAP = BASE_CVS['full-stack-gap-es'];
const SPANISH = JOB_POSTINGS['backend-junior-es'];
const ENGLISH = JOB_POSTINGS['remote-latam-en'];

let account: AccountApp;
const api = (of: AccountApp = account) => request(of.app.getHttpServer());

async function createCv({ name, language, content } = WITH_GAP): Promise<string> {
  const { id } = (await api().post('/api/base-cvs').send({ name, language }).expect(201)).body;
  await saveContent(id, 1, content);
  return id;
}

const saveContent = (id: string, revision: number, content: object) =>
  api().put(`/api/base-cvs/${id}/content`).send({ revision, content }).expect(200);

async function createJobPosting(body: object = SPANISH): Promise<string> {
  return (await api().post('/api/job-postings').send(body).expect(201)).body.id;
}

const analyses = (jobPostingId: string) => `/api/job-postings/${jobPostingId}/analyses`;

async function analyze(jobPostingId: string, cvId: string, today = TODAY) {
  return (await api().post(analyses(jobPostingId)).send({ cvId, today }).expect(201)).body;
}

const read = async (path: string) => (await api().get(path).expect(200)).body;

beforeEach(async () => {
  account = await startAsNewAccount();
});

afterEach(async () => {
  await account.app.close();
});

describe('Analizar una oferta contra un CV base', () => {
  it('sin LLM configurado devuelve el parseo y los datos calculados', async () => {
    const [cvId, jobPostingId] = [await createCv(), await createJobPosting(ENGLISH)];
    expect((await read('/api/llm/settings')).settings).toBeNull();

    const analysis = await analyze(jobPostingId, cvId);

    expect(analysis).toEqual({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      jobPostingId,
      cvId,
      cvName: WITH_GAP.name,
      cvRevision: 2,
      cvChanged: false,
      jobPostingChanged: false,
      removedElementIds: [],
      analyzedOn: TODAY,
      createdAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
      parsing: { checks: expect.arrayContaining([{ check: 'contact', status: 'passed', findings: [] }]) },
      requirements: {
        computed: {
          experience: { months: expect.any(Number), uncountedJobs: 0, notStartedJobs: 0 },
          gaps: [expect.objectContaining({ months: 8, name: 'Desarrollador frontend junior · Pampa Cloud' })],
          language: { cv: 'es', jobPosting: 'en', needsEnglishCv: true },
        },
      },
    });
  });

  it('se vuelve a ver sin recalcular, aunque cambien el CV y la oferta', async () => {
    const [cvId, jobPostingId] = [await createCv(), await createJobPosting()];
    const analysis = await analyze(jobPostingId, cvId);
    expect(await read(`${analyses(jobPostingId)}/${analysis.id}`)).toEqual(analysis);

    const { company, role, location, publishedOn } = SPANISH;
    await api()
      .put(`/api/job-postings/${jobPostingId}`)
      .send({ company, role, location, publishedOn, language: 'en' })
      .expect(200);
    await saveContent(cvId, 2, { ...WITH_GAP.content, experience: [] });

    const after = await read(`${analyses(jobPostingId)}/${analysis.id}`);
    expect(after.parsing).toEqual(analysis.parsing);
    expect(after.requirements).toEqual(analysis.requirements);
    // El resultado es el de antes, y se dice que quedó viejo.
    expect(after).toMatchObject({ cvChanged: true, jobPostingChanged: true });
  });

  it('si el CV cambió después, lo dice, junto con los elementos que ya no están', async () => {
    const [cvId, jobPostingId] = [await createCv(), await createJobPosting()];
    const { id } = await analyze(jobPostingId, cvId);
    const [removed, kept] = [WITH_GAP.content.experience[1], WITH_GAP.content.experience[0]];
    await saveContent(cvId, 2, { ...WITH_GAP.content, experience: [kept] });

    const outdated = await read(`${analyses(jobPostingId)}/${id}`);
    expect(outdated).toMatchObject({ cvRevision: 2, cvChanged: true, removedElementIds: [removed.id] });

    const again = await analyze(jobPostingId, cvId);
    expect(again).toMatchObject({ cvRevision: 3, cvChanged: false, removedElementIds: [] });
    expect(again.requirements.computed.gaps).toEqual([]);
  });

  it('cambiar el idioma del CV deja viejo el análisis, y cambiar solo el nombre no', async () => {
    const [cvId, jobPostingId] = [await createCv(), await createJobPosting()];
    const { id } = await analyze(jobPostingId, cvId);
    const update = (body: object) => api().patch(`/api/base-cvs/${cvId}`).send(body).expect(200);
    const saved = () => read(`${analyses(jobPostingId)}/${id}`);

    await update({ name: 'Otro nombre', language: 'es' });
    expect(await saved()).toMatchObject({ cvName: 'Otro nombre', cvChanged: false });

    await update({ name: 'Otro nombre', language: 'en' });
    expect(await saved()).toMatchObject({ cvChanged: true, removedElementIds: [] });
  });

  it('corregir otro dato de la oferta no deja viejo el análisis: no lo mira', async () => {
    const [cvId, jobPostingId] = [await createCv(), await createJobPosting()];
    const { id } = await analyze(jobPostingId, cvId);
    const { role, location, publishedOn } = SPANISH;

    await api()
      .put(`/api/job-postings/${jobPostingId}`)
      .send({ company: 'Otra empresa', role, location, publishedOn, language: 'es' })
      .expect(200);

    expect(await read(`${analyses(jobPostingId)}/${id}`)).toMatchObject({ jobPostingChanged: false });
  });

  it('volver a analizar conserva el anterior, y la lista va del último al primero', async () => {
    const jobPostingId = await createJobPosting();
    const [first, second] = [await createCv(), await createCv(BASE_CVS['backend-es'])];
    const older = await analyze(jobPostingId, first, YESTERDAY);
    const newer = await analyze(jobPostingId, second);

    expect(await read(analyses(jobPostingId))).toEqual([
      {
        id: newer.id,
        jobPostingId,
        cvId: second,
        cvName: 'Backend · español',
        analyzedOn: TODAY,
        createdAt: newer.createdAt,
      },
      {
        id: older.id,
        jobPostingId,
        cvId: first,
        cvName: 'Full stack · con brecha',
        analyzedOn: YESTERDAY,
        createdAt: older.createdAt,
      },
    ]);
  });

  it('la lista de todas las ofertas trae solo el último de cada una', async () => {
    const [cvId, analyzed, other, without] = [
      await createCv(),
      await createJobPosting(),
      await createJobPosting(ENGLISH),
      await createJobPosting(),
    ];
    await analyze(analyzed, cvId);
    const last = await analyze(analyzed, cvId);
    const only = await analyze(other, cvId);

    const query = vi.spyOn(account.app.get(PrismaService), '$queryRaw');
    const latest: { id: string; jobPostingId: string }[] = await read('/api/analyses/latest');
    // Los elige la base: el historial entero no llega al back.
    expect(await query.mock.results[0]?.value).toHaveLength(2);

    expect(new Map(latest.map(({ id, jobPostingId }) => [jobPostingId, id]))).toEqual(
      new Map([
        [analyzed, last.id],
        [other, only.id],
      ]),
    );
    expect(latest).toHaveLength(2);
    expect(latest).toContainEqual(expect.objectContaining({ id: last.id, createdAt: last.createdAt }));
    expect(await read(analyses(without))).toEqual([]);
  });
});

describe('Pedidos que no se pueden analizar', () => {
  it('una oferta sin texto responde 422 y no guarda nada', async () => {
    const [cvId, jobPostingId] = [await createCv(), await createJobPosting()];
    // La API todavía no deja cargar una oferta sin texto.
    await account.app.get(PrismaService).jobPosting.update({ where: { id: jobPostingId }, data: { text: ' \n' } });

    const { body } = await api().post(analyses(jobPostingId)).send({ cvId, today: TODAY }).expect(422);

    expect(body.code).toBe('job_posting_without_text');
    expect(await read(analyses(jobPostingId))).toEqual([]);
  });

  it('acepta el día siguiente al del servidor: en otra zona ya es mañana', async () => {
    const tomorrow = daysFromNow(1);

    expect((await analyze(await createJobPosting(), await createCv(), tomorrow)).analyzedOn).toBe(tomorrow);
  });

  it.each([
    ['sin CV', { cvId: undefined }, 'cvId', 'required'],
    ['con un CV que no es un id', { cvId: 'backend' }, 'cvId', 'invalid'],
    ['sin el día', { today: undefined }, 'today', 'required'],
    ['con el CV sin elegir', { cvId: '' }, 'cvId', 'required'],
    ['con un día que no existe', { today: '2026-02-30' }, 'today', 'invalid'],
    ['con un día que ya pasó en todos lados', { today: daysFromNow(-2) }, 'today', 'invalid'],
    ['con un día que no llegó en ningún lado', { today: daysFromNow(2) }, 'today', 'invalid'],
    ['con un día imposible', { today: '9999-12-31' }, 'today', 'invalid'],
  ])('%s responde 400', async (_, change, field, code) => {
    const jobPostingId = await createJobPosting();

    const { body } = await api()
      .post(analyses(jobPostingId))
      .send({ cvId: randomUUID(), today: TODAY, ...change })
      .expect(400);

    expect(body).toMatchObject({ code: 'validation_failed', errors: [{ field, code }] });
  });

  it('una oferta, un CV o un análisis que no existen responden 404', async () => {
    const [cvId, jobPostingId] = [await createCv(), await createJobPosting()];
    const { id } = await analyze(jobPostingId, cvId);
    const other = await createJobPosting();

    for (const attempt of [
      api().post(analyses(randomUUID())).send({ cvId, today: TODAY }),
      api().post(analyses(jobPostingId)).send({ cvId: randomUUID(), today: TODAY }),
      api().get(analyses(randomUUID())),
      api().get(`${analyses(jobPostingId)}/${randomUUID()}`),
      api().get(`${analyses(jobPostingId)}/ultimo`),
      api().get(`${analyses(other)}/${id}`),
    ]) {
      expect((await attempt.expect(404)).body).toMatchObject({ code: 'not_found' });
    }
  });
});

describe('Borrar lo que se analizó', () => {
  it.each(['la oferta', 'el CV'])('borrar %s mientras se analiza responde 404', async (deleted) => {
    const [cvId, jobPostingId] = [await createCv(), await createJobPosting()];
    const [prisma, cvs] = [account.app.get(PrismaService), account.app.get(BaseCvService)];
    const find = cvs.find.bind(cvs);
    vi.spyOn(cvs, 'find').mockImplementationOnce(async (...args) => {
      const cv = await find(...args);
      if (deleted === 'el CV') await prisma.cv.delete({ where: { id: cvId } });
      else await prisma.jobPosting.delete({ where: { id: jobPostingId } });
      return cv;
    });

    const { body } = await api().post(analyses(jobPostingId)).send({ cvId, today: TODAY });

    expect(body).toMatchObject({ status: 404, code: 'not_found' });
  });

  it('borrar la oferta borra sus análisis, y los de otra oferta quedan', async () => {
    const [cvId, deleted, kept] = [await createCv(), await createJobPosting(), await createJobPosting()];
    const { id } = await analyze(deleted, cvId);
    const other = await analyze(kept, cvId);

    await api().delete(`/api/job-postings/${deleted}`).expect(204);

    await api()
      .get(`${analyses(deleted)}/${id}`)
      .expect(404);
    expect(await read('/api/analyses/latest')).toMatchObject([{ id: other.id }]);
  });

  it('borrar el CV borra los suyos, y la oferta queda sin análisis', async () => {
    const [cvId, jobPostingId] = [await createCv(), await createJobPosting()];
    const { id } = await analyze(jobPostingId, cvId);

    await api().delete(`/api/base-cvs/${cvId}`).expect(204);

    await api()
      .get(`${analyses(jobPostingId)}/${id}`)
      .expect(404);
    expect(await read(analyses(jobPostingId))).toEqual([]);
    expect(await read('/api/analyses/latest')).toEqual([]);
  });
});

describe('Un análisis de otra cuenta', () => {
  let other: AccountApp;

  beforeEach(async () => {
    other = await startAsNewAccount();
  });

  afterEach(async () => {
    await other.app.close();
  });

  it('no se lista ni se lee, y no se puede analizar con una oferta o un CV ajenos', async () => {
    const [cvId, jobPostingId] = [await createCv(), await createJobPosting()];
    const { id } = await analyze(jobPostingId, cvId);
    const own = (await api(other).post('/api/job-postings').send(SPANISH).expect(201)).body.id;

    expect((await api(other).get('/api/analyses/latest').expect(200)).body).toEqual([]);
    for (const attempt of [
      api(other).get(analyses(jobPostingId)),
      api(other).get(`${analyses(jobPostingId)}/${id}`),
      api(other).post(analyses(jobPostingId)).send({ cvId, today: TODAY }),
      api(other).post(analyses(own)).send({ cvId, today: TODAY }),
    ]) {
      expect((await attempt.expect(404)).body).toMatchObject({ code: 'not_found' });
    }
    expect(await read(analyses(jobPostingId))).toHaveLength(1);
  });
});
