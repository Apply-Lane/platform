import { readFileSync } from 'node:fs';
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

    expect(body).toMatchObject({ company: 'Nubix Pagos', role: 'Backend “Junior”' });
  });

  it('si el modelo recorta la fecha, se lee lo que la oferta dice alrededor', async () => {
    llm.reply(TASK, { ...NOTHING, publishedQuote: '30 de noviembre' });
    const { body } = await extract('Publicada el 30 de noviembre de 2024.').expect(200);
    expect(body).toMatchObject({ publishedOn: '2024-11-30', publishedOnEstimatedFrom: null });

    llm.reply(TASK, { ...NOTHING, publishedQuote: '30 days ago' });
    expect((await extract('Posted more than 30 days ago').expect(200)).body).toEqual(EMPTY);
  });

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
