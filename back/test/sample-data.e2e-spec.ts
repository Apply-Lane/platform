import { Module } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { LOCAL_ACCOUNT_ID } from '../src/account/index.js';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/index.js';
import { BaseCvService } from '../src/cv/index.js';
import { JobPostingService } from '../src/job-posting/index.js';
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

    await load();

    expect([await list('base-cvs'), await list('job-postings')]).toEqual(before);
  });

  it('no registra eventos de las métricas: no son hechos del usuario', async () => {
    await load();

    expect(await account.app.get(MetricsService).list(account.accountId)).toEqual([]);
  });

  it('dos corridas a la vez terminan bien y no duplican', async () => {
    const runs = await Promise.all([load({ reset: true }), load({ reset: true })]);

    expect(runs.flat().flatMap(({ edited }) => edited)).toEqual([]);
    expect(await list('base-cvs')).toHaveLength(4);
    expect(await list('job-postings')).toHaveLength(5);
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

async function editPosting({ id }: { id: string }, changes: Record<string, string> = { role: 'Puesto corregido' }) {
  await api().patch(`/api/job-postings/${id}`).send(changes).expect(200);
}

/** Mete una edición entre la lectura del ejemplo y su borrado. */
function afterFind(service: BaseCvService | JobPostingService, id: string, edit: () => Promise<unknown>) {
  const find = service.find.bind(service);
  vi.spyOn(service, 'find').mockImplementationOnce(async function intercept(accountId, readId): Promise<never> {
    const found = await find(accountId, readId);
    if (readId === id) await edit();
    else vi.mocked(service.find).mockImplementationOnce(intercept);
    return found as never;
  });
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

  it.each([{ reset: true }, { reset: true, discardEdits: true }])(
    'conserva lo que se editó justo antes de borrarlo, con %j',
    async (options) => {
      await load();
      const [cv] = await list('base-cvs');
      const [posting] = await list('job-postings');
      const prisma = account.app.get(PrismaService);
      afterFind(account.app.get(BaseCvService), cv.id, () =>
        prisma.cv.update({ where: { id: cv.id }, data: { revision: { increment: 1 } } }),
      );
      afterFind(account.app.get(JobPostingService), posting.id, () => editPosting(posting));

      const results = await load(options);

      expect(results.map(({ edited }) => edited.length)).toEqual([1, 1]);
      expect((await api().get(`/api/base-cvs/${cv.id}`)).body.revision).toBe(2);
      expect((await api().get(`/api/job-postings/${posting.id}`)).body.role).toBe('Puesto corregido');
    },
  );

  it.each([{ reset: true }, { reset: true, discardEdits: true }])(
    'conserva y avisa un CV que el usuario exportó, con %j',
    async (options) => {
      await load();
      const [cv] = await list('base-cvs');
      await api().post(`/api/base-cvs/${cv.id}/exports`).send({ revision: 1 }).expect(201);

      const results = await load(options);

      expect(results.map(({ edited }) => edited.length)).toEqual([1, 0]);
      expect((await list('base-cvs')).find(({ id }: { id: string }) => id === cv.id)).toEqual(cv);
    },
  );

  it('conserva un ejemplo renombrado o en otro idioma, y con discardEdits vuelve a ser el original', async () => {
    await load();
    const [first, second] = await list('base-cvs');
    const update = (id: string, body: object) => api().patch(`/api/base-cvs/${id}`).send(body).expect(200);
    await update(first.id, { name: 'Mío', language: first.language });
    await update(second.id, { name: second.name, language: second.language === 'es' ? 'en' : 'es' });
    const touched = async () =>
      (await list('base-cvs')).filter(({ id }: { id: string }) => [first.id, second.id].includes(id));
    const before = await touched();

    const [kept] = await load({ reset: true });
    expect(kept.edited).toHaveLength(2);
    expect(await touched()).toEqual(before);

    const [discarded] = await load({ reset: true, discardEdits: true });
    expect(discarded.edited).toEqual([]);
    const names = async () => (await touched()).map(({ name }: { name: string }) => name).sort();
    expect(await names()).toEqual([first.name, second.name].sort());
  });

  it('el duplicado de un ejemplo es del usuario: no se borra nunca', async () => {
    await load();
    const [{ id, language }] = await list('base-cvs');
    const { body } = await api().post(`/api/base-cvs/${id}/duplicate`).send({ name: 'Mío', language }).expect(201);
    const copy = (await api().get(`/api/base-cvs/${body.id}`).expect(200)).body;

    await load({ reset: true, discardEdits: true });

    expect((await api().get(`/api/base-cvs/${body.id}`).expect(200)).body).toEqual(copy);
    expect(await list('base-cvs')).toHaveLength(5);
  });

  it('un ejemplo que el usuario borró vuelve a cargarse como el original, aunque lo haya exportado', async () => {
    await load();
    const [cv] = await list('base-cvs');
    await api().post(`/api/base-cvs/${cv.id}/exports`).send({ revision: 1 }).expect(201);
    await api().delete(`/api/base-cvs/${cv.id}`).expect(204);
    expect(await list('base-cvs')).toHaveLength(3);

    const [result] = await load();

    expect(result).toMatchObject({ created: 1, existing: 3 });
    expect((await api().get(`/api/base-cvs/${cv.id}`).expect(200)).body).toMatchObject({ name: cv.name, revision: 1 });
  });

  it('cambiar solo el lugar de una oferta también es editarla, incluso justo antes de borrarla', async () => {
    await load();
    const [posting, other] = await list('job-postings');
    await editPosting(posting, { location: 'Salta' });
    afterFind(account.app.get(JobPostingService), other.id, () => editPosting(other, { location: 'Jujuy' }));

    await load({ reset: true });

    expect((await api().get(`/api/job-postings/${posting.id}`)).body.location).toBe('Salta');
    expect((await api().get(`/api/job-postings/${other.id}`)).body.location).toBe('Jujuy');
  });

  it('un análisis hecho con los ejemplos no los conserva: se borra con ellos', async () => {
    await load();
    const [{ id: cvId }] = await list('base-cvs');
    const [{ id: jobPostingId }] = await list('job-postings');
    const body = { cvId, today: '2026-12-24' };
    await api().post(`/api/job-postings/${jobPostingId}/analyses`).send(body).expect(201);

    const results = await load({ reset: true });

    expect(results.map(({ edited }) => edited.length)).toEqual([0, 0]);
    expect(await list(`job-postings/${jobPostingId}/analyses`)).toEqual([]);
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

  it('el lugar de cada oferta es el que dice su texto', async () => {
    for (const { location, text } of await openAll('job-postings')) expect(text).toContain(location);
  });

  it('la API acepta cada oferta tal como está y detecta su idioma', async () => {
    for (const { company, role, location, text, publishedOn, language } of await openAll('job-postings')) {
      const input = { company, role, location, text, publishedOn };
      const { body } = await api().post('/api/job-postings').send(input).expect(201);
      expect(body).toMatchObject({ ...input, language });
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
  const run = async (args: string[], config = loadConfig()) => {
    const lines: string[] = [];
    await runSeed(args, config, (line) => lines.push(line));
    return lines;
  };

  it('carga en la cuenta local, y antes dice en qué base', async () => {
    const prisma = account.app.get(PrismaService);
    await prisma.cv.deleteMany({ where: { accountId: LOCAL_ACCOUNT_ID } });
    await prisma.jobPosting.deleteMany({ where: { accountId: LOCAL_ACCOUNT_ID } });

    const [target] = await run([]);

    const { host, pathname, password } = new URL(loadConfig().databaseUrl);
    expect(target).toContain(`${host}${pathname}`);
    expect(target).not.toContain(`:${password}`);
    const local = await createApp();
    await local.init();
    const count = async (path: string) => (await request(local.getHttpServer()).get(`/api/${path}`)).body.length;
    const counts = [await count('base-cvs'), await count('job-postings')];
    await local.close();
    expect(counts).toEqual([4, 5]);
  });

  it('con --reset dice cuántos borró', async () => {
    const prisma = account.app.get(PrismaService);
    await prisma.cv.deleteMany({ where: { accountId: LOCAL_ACCOUNT_ID } });
    await prisma.jobPosting.deleteMany({ where: { accountId: LOCAL_ACCOUNT_ID } });
    await run([]);
    await prisma.jobPosting.updateMany({
      where: { accountId: LOCAL_ACCOUNT_ID, language: 'en' },
      data: { role: 'Corregido' },
    });
    const kept = await prisma.jobPosting.count({ where: { accountId: LOCAL_ACCOUNT_ID, language: 'en' } });
    expect(kept).toBeGreaterThan(0);

    const summary = (await run(['--reset'])).join('\n');

    expect(summary).toContain('base-cv: 4 borrados, 4 nuevos, 0 ya estaban');
    expect(summary).toContain(`job-posting: ${5 - kept} borrados, ${5 - kept} nuevos, ${kept} ya estaban`);
    expect((await run([])).join('\n')).not.toContain('borrados');
  });

  it('en producción se niega antes de abrir la base', async () => {
    const config = loadConfig({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://nobody@127.0.0.1:1/none',
      PDF_URL: 'fake',
    });

    await expect(run([], config)).rejects.toThrow(/no se cargan en producción/);
  });

  it.each([
    'postgresql://user:secreta@db.example.com:5432/applylane',
    'postgresql://user:secreta@localhost:5432/applylane?host=db.example.com',
    'postgresql:///applylane',
  ])('con una base que no es local se niega sin abrirla ni mostrar la contraseña: %s', async (DATABASE_URL) => {
    const failure = await run([], loadConfig({ DATABASE_URL, PDF_URL: 'fake' })).catch((error: Error) => error.message);

    expect(failure).toMatch(/solo se cargan en una base local/);
    expect(failure).not.toContain('secreta');
  });

  it.each([[['--rest']], [['--discard-edits']]])('con %j explica cómo se usa y no carga nada', async (args) => {
    await expect(run(args)).rejects.toThrow(/Uso: npm run db:seed/);
  });
});
