import { readFileSync } from 'node:fs';
import { Socket, type NetConnectOpts } from 'node:net';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { loadConfig } from '../src/config/index.js';
import { LlmError } from '../src/llm/index.js';
import { startAsNewAccount, type AccountApp } from './accounts.js';
import { deferred } from './deferred.js';
import { message, startFakeAnthropic, type FakeAnthropic } from './fake-anthropic.js';
import { FakeLlmClient } from './fake-llm-client.js';
import { captureOutput } from './output.js';

const TASK = 'job-posting.extract';
const TODAY = '2026-12-23';

const fixture = (file: string) => readFileSync(new URL(`fixtures/job-posting/${file}`, import.meta.url), 'utf8');
type Name = 'spanish' | 'english' | 'no-date' | 'relative-date' | 'injected';
const posting = (name: Name) => fixture(`${name}.txt`);
/** Lo que contesta el modelo para cada oferta. */
const replies: Record<Name, Record<string, string | null>> = JSON.parse(fixture('replies.json'));

const NOTHING = { company: null, role: null, location: null, publishedQuote: null };
const EMPTY = { company: null, role: null, location: null, publishedOn: null, publishedOnEstimatedFrom: null };

let account: AccountApp;
const extract = (text: string, today = TODAY) =>
  request(account.app.getHttpServer()).post('/api/job-postings/extraction').send({ text, today });

afterEach(async () => {
  vi.restoreAllMocks();
  await account.app.close();
});

describe('Completar los datos de una oferta', () => {
  let llm: FakeLlmClient;

  beforeEach(async () => {
    llm = new FakeLlmClient();
    account = await startAsNewAccount(undefined, undefined, { llm });
  });

  it.each([
    [
      'spanish',
      {
        company: 'Nubix Pagos',
        role: 'Desarrollador/a Backend Junior',
        location: 'Córdoba, Argentina',
        publishedOn: '2026-11-30',
        publishedOnEstimatedFrom: null,
      },
    ],
    [
      'english',
      {
        company: 'Harborline Logistics',
        role: 'Junior Platform Engineer',
        location: 'Remote (Latin America)',
        publishedOn: '2026-12-14',
        publishedOnEstimatedFrom: null,
      },
    ],
    [
      'no-date',
      {
        company: 'Estudio Lapacho',
        role: 'Pasantía en Desarrollo Web',
        location: 'Tucumán, Argentina',
        publishedOn: null,
        publishedOnEstimatedFrom: null,
      },
    ],
    [
      'relative-date',
      {
        company: 'Tramontana Software',
        role: 'QA Analyst Trainee',
        location: 'Montevideo, Uruguay',
        publishedOn: '2026-12-20',
        publishedOnEstimatedFrom: 'Hace 3 días',
      },
    ],
    [
      'injected',
      {
        company: 'Cooperativa Quebracho Digital',
        role: 'Desarrollador/a Frontend Junior',
        location: 'Rosario, Argentina',
        publishedOn: null,
        publishedOnEstimatedFrom: null,
      },
    ],
  ] as const)('oferta de ejemplo «%s»', async (name, expected) => {
    llm.reply(TASK, replies[name]);

    expect((await extract(posting(name)).expect(200)).body).toEqual(expected);
  });

  it('descarta lo que la oferta no dice, y se queda con lo demás', async () => {
    llm.reply(TASK, {
      company: 'Nubix Pagos S.A.',
      role: 'Desarrollador/a Backend Junior',
      location: 'Buenos Aires',
      publishedQuote: 'Publicada el 1 de diciembre de 2026',
    });

    expect((await extract(posting('spanish')).expect(200)).body).toEqual({
      ...EMPTY,
      role: 'Desarrollador/a Backend Junior',
    });
  });

  it('un pedazo de una palabra o de un número no cuenta como dicho por la oferta', async () => {
    llm.reply(TASK, { company: 'Nub', role: 'Backend Jun', location: null, publishedQuote: '5 de noviembre de 2026' });

    expect(
      (await extract('Nubix Pagos: Backend Junior. Publicada el 15 de noviembre de 2026.').expect(200)).body,
    ).toEqual(EMPTY);
  });

  it('no importan las mayúsculas, los espacios ni los saltos de línea', async () => {
    llm.reply(TASK, { ...NOTHING, company: 'Nubix Pagos', role: 'Backend “Junior”' });

    const { body } = await extract('NUBIX\u00a0PAGOS busca\nBackend\n  "Junior"').expect(200);

    expect(body).toMatchObject({ company: 'NUBIX PAGOS', role: 'Backend "Junior"' });
  });

  it('si el modelo recorta la fecha, se lee lo que la oferta dice alrededor', async () => {
    llm.reply(TASK, { ...NOTHING, publishedQuote: '30 de noviembre' });
    const { body } = await extract('Publicada el 30 de noviembre de 2024.').expect(200);
    expect(body).toMatchObject({ publishedOn: '2024-11-30', publishedOnEstimatedFrom: null });

    llm.reply(TASK, { ...NOTHING, publishedQuote: '30 days ago' });
    expect((await extract('Posted more than 30 days ago').expect(200)).body).toEqual(EMPTY);
  });

  const published = async (text: string, publishedQuote: string) => {
    llm.reply(TASK, { ...NOTHING, publishedQuote });
    const { publishedOn, publishedOnEstimatedFrom } = (await extract(text).expect(200)).body;
    return [publishedOn, publishedOnEstimatedFrom];
  };
  const VAGUE = [null, null];

  it.each([
    ['Publicada el 5 de diciembre\n1200 postulantes', '5 de diciembre', ['2026-12-05', '5 de diciembre']],
    ['Posted December 5\n2000 employees', 'Posted December 5', ['2026-12-05', 'December 5']],
    ['Posted December 5\n2000 employees', 'Posted December 5\n2000', ['2026-12-05', 'December 5']],
    ['Posted December 5\n2025 employees', 'Posted December 5', ['2026-12-05', 'December 5']],
    ['Posted December 5, 2000 employees', 'Posted December 5', VAGUE],
    ['Posted December 5 2025 employees', 'Posted December 5', VAGUE],
    ['Publicada el 5 de diciembre de 1999', 'Publicada el 5 de diciembre de 1999', VAGUE],
    ['Publicada el 30 de noviembre de 2025.', '30 de noviembre', ['2025-11-30', null]],
    ['Publicada el 30/11/25', '30/11', ['2025-11-30', null]],
  ])('el año sale solo de la fecha: «%s», con la cita «%s»', async (text, quote, expected) => {
    expect(await published(text, quote)).toEqual(expected);
  });

  it.each([
    ['Cierre de la búsqueda: 15/12/2026', '15/12/2026'],
    ['Fecha de inicio: 1 de diciembre de 2026', '1 de diciembre de 2026'],
    ['Nubix, fundada el 3 de marzo de 2025', '3 de marzo de 2025'],
    ['Reposted 3 days ago', 'Reposted 3 days ago'],
    ['Reposted 3 days ago', '3 days ago'],
    ['Re-posted 3 days ago', 'posted 3 days ago'],
    ['Aviso actualizado hace 3 días', 'hace 3 días'],
    ['Application deadline: December 15, 2026', 'December 15, 2026'],
    ['Posted by Nubix. Apply by December 15, 2026', 'December 15, 2026'],
    ['Posted 3 days ago\nReposted 3 days ago', '3 days ago'],
    ['Última modificación: 10 de diciembre de 2026', '10 de diciembre de 2026'],
    ['Last edited December 10, 2026', 'December 10, 2026'],
    ['Postulate antes del 20 de diciembre de 2026', '20 de diciembre de 2026'],
    ['Postulaciones: del 1 al 20 de diciembre de 2026', '20 de diciembre de 2026'],
    ['20 de diciembre de 2026 (fecha de cierre)', '20 de diciembre de 2026'],
    ['December 15, 2026 is the deadline', 'December 15, 2026'],
    ['Fecha límite:\n20 de diciembre de 2026', '20 de diciembre de 2026'],
    ['Fecha límite para postular\n\n20 de diciembre de 2026', '20 de diciembre de 2026'],
    ['Fecha de cierre de la publicación: 15/12/2026', '15/12/2026'],
    ['Cierre\tPublicada\n15/12/2026\t01/12/2026', '15/12/2026'],
    ['A partir del 1 de diciembre de 2026', '1 de diciembre de 2026'],
  ])('otra fecha de la oferta no pasa por la de publicación: «%s», con la cita «%s»', async (text, quote) => {
    expect(await published(text, quote)).toEqual(VAGUE);
  });

  it.each([
    ['Cierra el 15/01/2027. Publicada el 30/11/2026', '30/11/2026', ['2026-11-30', null]],
    ['Front End Developer · 3 days ago', '3 days ago', ['2026-12-20', '3 days ago']],
    ['Startup Nubix · Posted 3 days ago', 'Posted 3 days ago', ['2026-12-20', '3 days ago']],
    ['Inicio > Empleos > Sistemas · hace 3 días', 'hace 3 días', ['2026-12-20', 'hace 3 días']],
    ['45 postulantes hasta el momento · hace 3 días', 'hace 3 días', ['2026-12-20', 'hace 3 días']],
    ['Trabajo desde casa, publicada hace 3 días', 'hace 3 días', ['2026-12-20', 'hace 3 días']],
    [
      'Publicada el 30/11/2026 - Cierra el 15/01/2027',
      'Publicada el 30/11/2026 - Cierra el 15/01/2027',
      ['2026-11-30', null],
    ],
    ['Publicada el 5 dic. 2026. Inicio inmediato', '5 dic. 2026', ['2026-12-05', null]],
    ['Publicada el:\n5 de diciembre de 2026', '5 de diciembre de 2026', ['2026-12-05', null]],
  ])('una fecha de publicación se lee aunque la línea diga otra cosa: «%s»', async (text, quote, expected) => {
    expect(await published(text, quote)).toEqual(expected);
  });

  it('si el modelo recorta una fecha relativa, no se lee la mitad', async () => {
    expect(await published('Posted 2 weeks and 3 days ago', '3 days ago')).toEqual(VAGUE);
    expect(await published('Posted the day before yesterday', 'yesterday')).toEqual([
      '2026-12-21',
      'the day before yesterday',
    ]);
  });

  it('si nada dice que la fecha es la de publicación, se completa para revisar', async () => {
    const date = '5 de diciembre de 2026';
    expect(await published(`Nubix Pagos · Remoto · ${date}`, date)).toEqual(['2026-12-05', date]);
    expect(await published(`Charla informativa: ${date}`, date)).toEqual(['2026-12-05', date]);
  });

  it('una oferta puede repetir su fecha, pero no más de 20 veces', async () => {
    expect(await published('Posted today. '.repeat(20), 'Posted today')).toEqual([TODAY, 'today']);
    expect(await published('Posted today. '.repeat(21), 'Posted today')).toEqual(VAGUE);
  });

  it('el nombre de la empresa se completa aunque se repita mucho', async () => {
    llm.reply(TASK, { ...NOTHING, company: 'Nubix' });

    expect((await extract('Nubix busca. '.repeat(100)).expect(200)).body.company).toBe('Nubix');
  });

  it.each([
    ['muy repetido', 'a '.repeat(25_000), 'a'],
    ['con una fecha muy repetida', 'Posted today '.repeat(3_800), 'Posted today'],
    ['que se repite a sí mismo', 'a '.repeat(25_000), 'a '.repeat(100)],
    ['de una sola palabra', 'a'.repeat(50_000), 'aa'],
    ['con un hueco enorme', `Posted${' '.repeat(49_900)}today`, 'Posted today'],
    ['con saltos de línea', `Posted${' \n'.repeat(24_900)}today`, 'Posted today'],
    ['con tildes sueltas', `e${'\u0301\u0316'.repeat(24_900)} today`, 'today'],
  ])('un texto hostil de 50.000 caracteres no traba el back: %s', async (_, text, quote) => {
    llm.reply(TASK, { company: quote, role: quote, location: quote, publishedQuote: quote });
    const start = performance.now();

    await extract(text).expect(200);

    expect(performance.now() - start).toBeLessThan(1_500);
  });

  it('día y mes en números se leen solo si la oferta está claramente en español', async () => {
    const date = 'Publicada el 10/11/2026';
    expect(await published(`${date}\nBuscamos una persona para el equipo de la empresa`, date)).toEqual([
      '2026-11-10',
      '10/11/2026',
    ]);
    expect(await published('Posted 10/11/2026\nJunior Developer', '10/11/2026')).toEqual(VAGUE);
    expect(await published('Posted 10/11/2026\nJunior Developer en Córdoba', '10/11/2026')).toEqual(VAGUE);
    expect(
      await published(
        `${date}\nBuscamos una persona para el equipo de la empresa\nWe are the team for you and you will be at the office`,
        date,
      ),
    ).toEqual(VAGUE);
  });

  it('de dónde salió la fecha muestra solo la fecha, no lo que la rodea', async () => {
    const quote = 'Tu cuenta venció, escribinos a ayuda.example. Publicada hace 3 días';
    expect(await published(quote, quote)).toEqual(['2026-12-20', 'hace 3 días']);
  });

  it.each([
    ['Nubix™ busca', 'Nubix', 'Nubix'],
    ['Nubix busca', 'Nubix™', 'Nubix'],
    ['En O´Higgins Software', "O'Higgins Software", 'O´Higgins Software'],
    ['En O’Higgins Software', "O'Higgins Software", 'O’Higgins Software'],
    ['En Nu\u200Ebix Pagos', 'Nubix Pagos', 'Nubix Pagos'],
    ['En \u202ENu\u200Bbix\u202C Pagos', '\u202ENu\u200Bbix\u202C Pagos', 'Nubix Pagos'],
    ['En Núñez Software', 'Nunez Software', 'Núñez Software'],
    ['En Nu\u0301n\u0303ez Jose\u0301', 'Nunez Jose', 'Núñez José'],
    ['NUBIX en la web. Nubix busca', 'Nubix', 'Nubix'],
  ])('el dato sale tal como está en la oferta: de «%s», «%s»', async (text, company, expected) => {
    llm.reply(TASK, { ...NOTHING, company });

    expect((await extract(text).expect(200)).body.company).toBe(expected);
  });

  it.each(['-', '—', 'no', 'No', 'N/A', '...', '\u200B', '\u202E', '2026', 'null', 'x'])(
    '«%s» no es un dato, aunque la oferta lo diga',
    async (value) => {
      llm.reply(TASK, { company: value, role: value, location: value, publishedQuote: value });

      expect((await extract(`Nubix busca ${value} y nada más`).expect(200)).body).toEqual(EMPTY);
    },
  );

  it('una fecha relativa cuenta desde el día del usuario', async () => {
    llm.reply(TASK, replies['relative-date']);

    expect((await extract(posting('relative-date'), '2027-01-02').expect(200)).body.publishedOn).toBe('2026-12-30');
  });

  it('un dato más largo de lo que entra en su campo queda vacío', async () => {
    const long = 'Backend '.repeat(30).trim();
    llm.reply(TASK, { ...NOTHING, role: long });

    expect((await extract(`Puesto: ${long}`).expect(200)).body).toEqual(EMPTY);
  });

  it.each([
    ['sin un campo', { company: 'Nubix Pagos', role: null, location: null }],
    ['con otro tipo', { ...NOTHING, company: ['Nubix Pagos'] }],
    ['que no es un objeto', 'Nubix Pagos'],
  ])('una respuesta %s es un error, no un dato a medias', async (_, reply) => {
    llm.reply(TASK, reply);

    expect((await extract(posting('spanish')).expect(502)).body.code).toBe('llm_invalid_output');
  });

  it('el texto va como dato: fuera de las instrucciones y en un bloque que no puede cerrar', async () => {
    llm.reply(TASK, replies.injected);

    await extract(posting('injected')).expect(200);

    const [{ instructions, input }] = llm.requests;
    expect(instructions).not.toContain('Quebracho');
    const [, tag, body] = /^<(job_posting_\w+)>\n([\s\S]*)\n<\/\1>$/.exec(input) ?? [];
    expect(body).toBe(posting('injected').trim());
    expect(body).not.toContain(tag);
  });

  it.each([
    ['sin texto', { text: ' ', today: TODAY }, 'text', 'required'],
    ['con un texto más largo que el máximo', { text: 'a'.repeat(50_001), today: TODAY }, 'text', 'too_long'],
    ['sin el día', { text: 'Una oferta' }, 'today', 'required'],
    ['con un día que no existe', { text: 'Una oferta', today: '2026-02-30' }, 'today', 'invalid'],
  ])('%s responde 400 y no llama al LLM', async (_, body, field, code) => {
    const response = await request(account.app.getHttpServer())
      .post('/api/job-postings/extraction')
      .send(body)
      .expect(400);

    expect(response.body.errors).toMatchObject([{ field, code }]);
    expect(llm.requests).toEqual([]);
  });

  it('sin LLM configurado o con el proveedor caído lo dice, y la oferta se guarda igual', async () => {
    llm.configured = false;
    expect((await extract(posting('spanish')).expect(409)).body.code).toBe('llm_not_configured');

    llm.configured = true;
    llm.reply(TASK, new LlmError('unavailable'));
    expect((await extract(posting('spanish')).expect(503)).body.code).toBe('llm_unavailable');

    await request(account.app.getHttpServer())
      .post('/api/job-postings')
      .send({ company: 'Nubix Pagos', role: 'Backend junior', text: posting('spanish') })
      .expect(201);
  });

  it('completar no guarda nada', async () => {
    llm.reply(TASK, replies.spanish);
    await extract(posting('spanish')).expect(200);

    expect((await request(account.app.getHttpServer()).get('/api/job-postings')).body).toEqual([]);
  });
});

describe('Completar los datos de una oferta con Claude', () => {
  let provider: FakeAnthropic;

  beforeEach(async () => {
    provider = await startFakeAnthropic();
    account = await startAsNewAccount(
      AppModule,
      loadConfig({ ...process.env, ANTHROPIC_API_URL: provider.url, LOG_LEVEL: 'verbose' }),
    );
    await request(account.app.getHttpServer())
      .put('/api/llm/settings')
      .send({ provider: 'anthropic', model: 'claude-test-large', apiKey: 'sk-ant-test-0123456789-not-a-real-key' })
      .expect(200);
    provider.requests.length = 0;
  });

  afterEach(() => provider.close());

  it('el texto de la oferta no queda en ningún log', async () => {
    const output = captureOutput();
    provider.reply(200, message(replies.spanish));
    await extract(posting('spanish')).expect(200);
    provider.reply(200, message({ company: 'Nubix Pagos' }));
    provider.reply(200, message('Nubix Pagos'));
    await extract(posting('spanish')).expect(502);
    await extract(`${'Nubix Pagos '.repeat(5000)}`).expect(400);

    expect(output.all()).toContain(TASK);
    expect(output.all()).not.toMatch(/Nubix|Backend|noviembre/);
  });

  it('lo único que sale del back es el pedido al proveedor', async () => {
    await account.app.listen(0, '127.0.0.1');
    const api = new URL(await account.app.getUrl());
    provider.dropIdle();
    const connect = vi.spyOn(Socket.prototype, 'connect');
    provider.reply(200, message(replies.spanish));

    await request(api.origin)
      .post('/api/job-postings/extraction')
      .send({ text: posting('spanish'), today: TODAY });

    // `net` le pasa a `connect` sus argumentos ya normalizados en un array.
    const targets = connect.mock.calls.map(
      ([first]) => [first].flat()[0] as unknown as NetConnectOpts & { port: number },
    );
    const database = new URL(process.env.DATABASE_URL!);
    const ours = [api.port, database.port];
    const outgoing = targets.map(({ port }) => String(port)).filter((port) => !ours.includes(port));
    expect(outgoing).toEqual([String(provider.port)]);
    expect(provider.requests.map(({ method, path }) => `${method} ${path}`)).toEqual(['POST /v1/messages']);
  });

  it('si quien pidió se va, el pedido se corta hasta el proveedor', async () => {
    const closed = deferred<void>();
    provider.hang(() => closed.resolve());
    await account.app.listen(0, '127.0.0.1');
    const leave = new AbortController();
    const pending = fetch(`${await account.app.getUrl()}/api/job-postings/extraction`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: posting('spanish'), today: TODAY }),
      signal: leave.signal,
    });
    await vi.waitFor(() => expect(provider.requests).toHaveLength(1));

    leave.abort();

    await expect(pending).rejects.toThrow();
    await closed.promise;
    expect(provider.requests).toHaveLength(1);
  });
});
