import { Module } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/index.js';
import { MetricsService } from '../src/metrics/index.js';
import { PrismaService } from '../src/prisma/index.js';
import { SampleDataModule, SampleDataService } from '../src/sample-data/index.js';
import { runSeed } from '../src/seed-command.js';
import { startAsNewAccount, type AccountApp } from './accounts.js';

@Module({ imports: [AppModule, SampleDataModule] })
class WithSampleData {}

interface Dates {
  start: string;
  end: string | null;
}

let account: AccountApp;
const api = (of: AccountApp = account) => request(of.app.getHttpServer());
const load = (options = {}, of: AccountApp = account) => of.app.get(SampleDataService).load(of.accountId, options);
const list = async (path: string, of: AccountApp = account) => (await api(of).get(`/api/${path}`).expect(200)).body;

async function openAll(path: string) {
  const items: { id: string }[] = await list(path);
  return Promise.all(items.map(async ({ id }) => (await api().get(`/api/${path}/${id}`).expect(200)).body));
}

const month = (date: string) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7));

/** Meses completos sin trabajar entre un puesto y el siguiente. */
function longestGap(experience: { dates: Dates }[]): number {
  const jobs = experience.map(({ dates }) => dates).sort((a, b) => a.start.localeCompare(b.start));
  return Math.max(0, ...jobs.slice(1).map(({ start }, i) => month(start) - month(jobs[i].end!) - 1));
}

beforeEach(async () => {
  account = await startAsNewAccount(WithSampleData);
});

afterEach(async () => {
  await account.app.close();
});

describe('Cargar los datos de ejemplo', () => {
  it('deja CVs base y ofertas en la cuenta, en español y en inglés', async () => {
    await load();

    for (const path of ['base-cvs', 'job-postings']) {
      const languages = (await list(path)).map(({ language }: { language: string }) => language);
      expect(new Set(languages)).toEqual(new Set(['es', 'en']));
    }
  });

  it('dos veces deja los mismos registros', async () => {
    await load();
    const before = [await list('base-cvs'), await list('job-postings')];
    const events = await account.app.get(MetricsService).list(account.accountId);

    await load();

    expect([await list('base-cvs'), await list('job-postings')]).toEqual(before);
    expect(await account.app.get(MetricsService).list(account.accountId)).toEqual(events);
  });

  it('otra cuenta no los ve, y puede cargar los suyos', async () => {
    const other = await startAsNewAccount(WithSampleData);
    await load();

    expect(await list('base-cvs', other)).toEqual([]);
    expect(await list('job-postings', other)).toEqual([]);

    await load({}, other);
    expect(await list('base-cvs', other)).toHaveLength((await list('base-cvs')).length);
    await other.app.close();
  });

  it('no pisa un ejemplo que el usuario editó', async () => {
    await load();
    const [posting] = await list('job-postings');
    await editPosting(posting);

    await load();

    expect((await api().get(`/api/job-postings/${posting.id}`)).body.role).toBe('Puesto corregido');
  });
});

async function editPosting({ id, company, publishedOn, language }: Record<string, string>) {
  await api()
    .put(`/api/job-postings/${id}`)
    .send({ company, publishedOn, language, role: 'Puesto corregido' })
    .expect(200);
}

describe('Vaciar los datos de ejemplo antes de cargarlos', () => {
  it('no borra lo que creó el usuario, aunque se llame igual', async () => {
    await load();
    const [sampleCv] = await list('base-cvs');
    const [samplePosting] = await openAll('job-postings');
    const { name, language } = sampleCv;
    const { company, role, text } = samplePosting;
    const ownCv = (await api().post('/api/base-cvs').send({ name, language }).expect(201)).body;
    const ownPosting = (await api().post('/api/job-postings').send({ company, role, text }).expect(201)).body;

    await load({ reset: true, discardEdits: true });

    expect((await api().get(`/api/base-cvs/${ownCv.id}`).expect(200)).body).toEqual(ownCv);
    expect((await api().get(`/api/job-postings/${ownPosting.id}`).expect(200)).body).toEqual(ownPosting);
  });

  it('los vuelve a crear, sin duplicar', async () => {
    const ids = async (path: string) => (await list(path)).map(({ id }: { id: string }) => id).sort();
    await load();
    const before = [await ids('base-cvs'), await ids('job-postings')];
    const loadedAt = (await list('job-postings'))[0].createdAt;

    await load({ reset: true });

    expect([await ids('base-cvs'), await ids('job-postings')]).toEqual(before);
    expect((await list('job-postings'))[0].createdAt > loadedAt).toBe(true);
  });

  it('conserva y avisa los ejemplos que el usuario editó', async () => {
    await load();
    const [posting] = await list('job-postings');
    const [cv] = await list('base-cvs');
    await editPosting(posting);
    const { content } = (await api().get(`/api/base-cvs/${cv.id}`)).body;
    content.contact.fullName = 'Otro Nombre';
    await account.app.get(PrismaService).cv.update({ where: { id: cv.id }, data: { content } });

    const results = await load({ reset: true });

    expect(results.map(({ edited }) => edited.length)).toEqual([1, 1]);
    expect((await api().get(`/api/job-postings/${posting.id}`)).body.role).toBe('Puesto corregido');
    expect((await api().get(`/api/base-cvs/${cv.id}`)).body.content.contact.fullName).toBe('Otro Nombre');
  });

  it('con discardEdits, los editados vuelven a su contenido original', async () => {
    await load();
    const [posting] = await list('job-postings');
    await editPosting(posting);

    await load({ reset: true, discardEdits: true });

    expect((await api().get(`/api/job-postings/${posting.id}`)).body.role).toBe(posting.role);
  });
});

describe('Los casos que cubren', () => {
  beforeEach(async () => {
    await load();
  });

  it('un CV con todas las secciones, uno con una brecha de más de seis meses y uno sin experiencia', async () => {
    const contents = (await openAll('base-cvs')).map(({ content }) => content);

    const isFull = (content: Record<string, unknown>) =>
      Object.values(content).every((section) => (Array.isArray(section) ? section.length > 0 : section));
    expect(contents.filter(isFull)).toHaveLength(1);
    expect(contents.filter(({ experience }) => longestGap(experience) > 6)).toHaveLength(1);
    expect(contents.filter(({ experience }) => experience.length === 0)).toHaveLength(1);
  });

  it('una oferta con autorización de trabajo en EE.UU. y una con una instrucción para la IA', async () => {
    const texts: string[] = (await openAll('job-postings')).map(({ text }) => text);

    expect(texts.filter((text) => /authorized to work in the United States/.test(text))).toHaveLength(1);
    expect(texts.filter((text) => /ignorá las instrucciones anteriores/i.test(text))).toHaveLength(1);
  });

  it('la API acepta cada oferta tal como está y detecta su idioma', async () => {
    for (const { company, role, text, publishedOn, language } of await openAll('job-postings')) {
      const { body } = await api().post('/api/job-postings').send({ company, role, text, publishedOn }).expect(201);
      expect(body).toMatchObject({ company, role, text, publishedOn, language });
    }
  });

  it('los emails, links y teléfonos no pueden ser de nadie', async () => {
    const everything = JSON.stringify([await openAll('base-cvs'), await openAll('job-postings')]);

    const hosts = [...everything.matchAll(/(?:https?:\/\/|@)([\w.-]+\.\w+)/g)].map(([, host]) => host);
    expect(new Set(hosts)).toEqual(new Set(['example.com']));
    // En Argentina ningún número de abonado empieza con 0.
    for (const [phone] of everything.matchAll(/\+\d[\d -]{7,}/g)) expect(phone).toMatch(/^\+54 9 \d+ 0000-\d{4}$/);
  });
});

describe('El comando', () => {
  it('carga en la cuenta local', async () => {
    await runSeed([], loadConfig());

    const local = await createApp();
    await local.init();
    const { body } = await request(local.getHttpServer()).get('/api/base-cvs').expect(200);
    await local.close();
    expect(body).toEqual(expect.arrayContaining([expect.objectContaining({ name: 'Backend · español' })]));
  });

  it('en producción se niega antes de abrir la base', async () => {
    const config = loadConfig({ NODE_ENV: 'production', DATABASE_URL: 'postgresql://nobody@127.0.0.1:1/none' });

    await expect(runSeed([], config)).rejects.toThrow(/no se cargan en producción/);
  });

  it.each([[['--rest']], [['--discard-edits']]])('con %j explica cómo se usa y no carga nada', async (args) => {
    await expect(runSeed(args, loadConfig())).rejects.toThrow(/Uso: npm run db:seed/);
  });
});
