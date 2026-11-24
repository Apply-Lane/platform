import { Body, Controller, Get, Logger, Module, Post, type INestApplication } from '@nestjs/common';
import { IsString } from 'class-validator';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { createApp } from '../src/app.js';

/** Lo que nunca puede quedar en un log: el texto de un CV y una API key. */
const CV_TEXT = 'Ana Pérez, desarrolladora backend con ocho años en Mendoza';
const FAKE_KEY = 'sk-test-9f8e7d6c5b4a3210-no-es-real';

class AnalyzeBody {
  @IsString()
  text: string;

  @IsString()
  apiKey: string;
}

/**
 * Endpoints que solo existen en este test. `analyze` hace lo que no hay que
 * hacer: loguea la API key como parámetro, para comprobar que el logger la
 * tapa igual.
 */
@Controller('probe')
class ProbeController {
  private readonly logger = new Logger('Probe');

  @Post('analyze')
  analyze(@Body() body: AnalyzeBody) {
    this.logger.log('Analizando la oferta', { provider: 'fake', apiKey: body.apiKey });
    return { length: body.text.length };
  }

  @Get('crash')
  crash() {
    throw new Error('Se rompió algo adentro del servicio');
  }
}

@Module({ imports: [AppModule], controllers: [ProbeController] })
class ProbeModule {}

/** Captura todo lo que el back escribe en stdout y stderr mientras dura el test. */
function captureOutput() {
  const stdout: string[] = [];
  const stderr: string[] = [];
  vi.spyOn(process.stdout, 'write').mockImplementation((chunk: string | Uint8Array) => {
    stdout.push(String(chunk));
    return true;
  });
  vi.spyOn(process.stderr, 'write').mockImplementation((chunk: string | Uint8Array) => {
    stderr.push(String(chunk));
    return true;
  });
  const lines = () =>
    stdout
      .join('')
      .split('\n')
      .filter((line) => line.trim() !== '');
  return {
    /** Descarta lo capturado hasta ahora (el arranque de la app). */
    clear: () => {
      stdout.length = 0;
      stderr.length = 0;
    },
    lines,
    records: () => lines().map((line) => JSON.parse(line) as Record<string, unknown>),
    all: () => stdout.join('') + stderr.join(''),
    stderr: () => stderr.join(''),
  };
}

describe('Logs del back', () => {
  let app: INestApplication;
  let output: ReturnType<typeof captureOutput>;
  const api = () => request(app.getHttpServer());

  async function start(logLevel: string) {
    vi.stubEnv('LOG_LEVEL', logLevel);
    output = captureOutput();
    app = await createApp(ProbeModule);
    await app.init();
    output.clear();
  }

  /** El registro de acceso se escribe cuando termina la respuesta: se espera a que aparezca. */
  async function accessRecords(count: number) {
    await vi.waitFor(() => expect(output.records().filter((r) => r.context === 'HTTP')).toHaveLength(count));
    return output.records().filter((r) => r.context === 'HTTP');
  }

  afterEach(async () => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    await app?.close();
  });

  it('un pedido con el texto de un CV y una API key no deja ninguno de los dos en los logs', async () => {
    await start('verbose');

    await api()
      .post('/api/probe/analyze')
      .set('Authorization', `Bearer ${FAKE_KEY}`)
      .send({ text: CV_TEXT, apiKey: FAKE_KEY })
      .expect(201);
    await api().post('/api/probe/analyze').send({ text: CV_TEXT, apiKey: FAKE_KEY, extra: CV_TEXT }).expect(400);
    await api().post('/api/ruta-que-no-existe').send({ text: CV_TEXT, apiKey: FAKE_KEY }).expect(404);
    await api()
      .get(`/api/probe/crash?q=${encodeURIComponent(CV_TEXT)}`)
      .expect(500);

    await accessRecords(4);
    expect(output.all()).not.toContain(CV_TEXT);
    expect(output.all()).not.toContain(FAKE_KEY);
    expect(output.all()).not.toContain('Mendoza');
    expect(output.records()).toContainEqual(
      expect.objectContaining({ message: 'Analizando la oferta', provider: 'fake', apiKey: '[REDACTED]' }),
    );
  });

  it('cada línea de log de un pedido es JSON y lleva el identificador del pedido', async () => {
    await start('log');

    const response = await api().get('/api/probe/crash').expect(500);

    const requestId = response.headers['x-request-id'];
    expect(requestId).toMatch(/^[0-9a-f-]{36}$/);
    const [access] = await accessRecords(1);
    expect(access).toMatchObject({
      level: 'log',
      requestId,
      method: 'GET',
      path: '/api/probe/crash',
      status: 500,
      durationMs: expect.any(Number),
    });
    const forRequest = output.records().filter((r) => r.requestId === requestId);
    expect(forRequest.map((r) => r.level).sort()).toEqual(['error', 'log']);
    expect(output.lines()).toHaveLength(forRequest.length);
    expect(output.stderr()).toBe('');
  });

  it('un error inesperado queda en el log con su traza', async () => {
    await start('log');

    await api().get('/api/probe/crash').expect(500);

    await accessRecords(1);
    const error = output.records().find((r) => r.level === 'error');
    expect(error).toMatchObject({
      requestId: expect.any(String),
      error: {
        message: 'Se rompió algo adentro del servicio',
        stack: expect.stringContaining('ProbeController.crash'),
      },
    });
  });

  it('dos pedidos tienen identificadores distintos', async () => {
    await start('log');

    const first = await api().get('/api/account');
    const second = await api().get('/api/account');

    expect(first.headers['x-request-id']).not.toBe(second.headers['x-request-id']);
  });

  it('el nivel se configura con LOG_LEVEL: con warn no se registra el acceso, sí los errores', async () => {
    await start('warn');

    await api().get('/api/account').expect(200);
    await api().get('/api/probe/crash').expect(500);

    await vi.waitFor(() => expect(output.records().map((r) => r.level)).toEqual(['error']));
  });
});
