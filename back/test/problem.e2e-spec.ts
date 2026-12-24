import { Body, Controller, Get, Module, Post, type INestApplication } from '@nestjs/common';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { createApp } from '../src/app.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const MISSING_ID = '00000000-0000-4000-8000-00000000dead';
const TAKEN_ID = '00000000-0000-4000-8000-00000000beef';

class ProbeBody {
  @IsString()
  @IsNotEmpty()
  @MaxLength(10)
  name: string;
}

@Controller('probe')
class ProbeController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('missing')
  missing() {
    return this.prisma.account.findUniqueOrThrow({ where: { id: MISSING_ID } });
  }

  @Post('duplicate')
  async duplicate() {
    await this.prisma.account.create({ data: { id: TAKEN_ID } });
    return this.prisma.account.create({ data: { id: TAKEN_ID } });
  }

  @Get('crash')
  crash() {
    throw new Error('SELECT * FROM accounts WHERE secret = 1 falló en la tabla accounts');
  }

  @Post('echo')
  echo(@Body() body: ProbeBody) {
    return body;
  }
}

@Module({ imports: [AppModule], controllers: [ProbeController] })
class ProbeModule {}

describe('Errores de la API', () => {
  let app: INestApplication;
  const api = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createApp(ProbeModule);
    await app.init();
  });

  beforeEach(async () => {
    await app.get(PrismaService).account.deleteMany({ where: { id: TAKEN_ID } });
  });

  afterAll(async () => {
    await app.close();
  });

  it('pedir un recurso que no existe devuelve 404 con su code, no 500', async () => {
    const response = await api().get('/api/probe/missing').expect(404);

    expect(response.body).toMatchObject({ status: 404, code: 'not_found' });
  });

  it('mandar un campo desconocido devuelve 400 y nombra el campo', async () => {
    const response = await api().post('/api/probe/echo').send({ name: 'Ana', nickname: 'x' }).expect(400);

    expect(response.body).toMatchObject({
      status: 400,
      code: 'validation_failed',
      errors: [{ field: 'nickname', code: 'unknown' }],
    });
  });

  it.each([
    ['falta', {}, 'required'],
    ['está vacío', { name: '' }, 'required'],
    ['es de otro tipo', { name: 5 }, 'invalid'],
    ['es demasiado largo', { name: 'Ana María Fernández' }, 'too_long'],
  ])('un campo que %s se informa con su problema', async (_, body, code) => {
    const response = await api().post('/api/probe/echo').send(body).expect(400);

    expect(response.body.code).toBe('validation_failed');
    expect(response.body.errors).toEqual([{ field: 'name', code, detail: expect.any(String) }]);
  });

  it('un valor duplicado devuelve 409', async () => {
    const response = await api().post('/api/probe/duplicate').expect(409);

    expect(response.body).toMatchObject({ status: 409, code: 'conflict' });
  });

  it('un error inesperado devuelve 500 con un mensaje genérico, sin detalles internos', async () => {
    const response = await api().get('/api/probe/crash').expect(500);

    expect(response.body).toEqual({
      status: 500,
      code: 'internal_error',
      title: 'Error inesperado',
      detail: 'Ocurrió un error inesperado.',
    });
    expect(response.text).not.toMatch(/SELECT|accounts|secret|stack|\.ts|\.js/);
  });

  it('acepta cuerpos de hasta 1 MB y rechaza los más grandes con 413', async () => {
    const kb = (size: number) => ({ name: 'x'.repeat(size * 1024) });

    const accepted = await api().post('/api/probe/echo').send(kb(500));
    const rejected = await api().post('/api/probe/echo').send(kb(1500));

    expect(accepted.body.code).toBe('validation_failed');
    expect(rejected.status).toBe(413);
    expect(rejected.body.code).toBe('payload_too_large');
  });

  it('todas las respuestas de error tienen la misma forma', async () => {
    const responses = await Promise.all([
      api().get('/api/probe/missing'),
      api().post('/api/probe/duplicate'),
      api().get('/api/probe/crash'),
      api().post('/api/probe/echo').send({ nickname: 'x' }),
      api().post('/api/probe/echo').type('json').send('{ esto no es JSON'),
      api()
        .post('/api/probe/echo')
        .send({ name: 'x'.repeat(1500 * 1024) }),
      api().get('/api/ruta-que-no-existe'),
      api().delete('/api/account'),
    ]);

    expect(responses.map((r) => [r.status, r.body.code])).toEqual([
      [404, 'not_found'],
      [409, 'conflict'],
      [500, 'internal_error'],
      [400, 'validation_failed'],
      [400, 'bad_request'],
      [413, 'payload_too_large'],
      [404, 'not_found'],
      [404, 'not_found'],
    ]);
    for (const response of responses) {
      expect(response.headers['content-type']).toMatch(/^application\/problem\+json/);
      const { errors, ...problem } = response.body;
      expect(problem).toEqual({
        status: response.status,
        code: expect.any(String),
        title: expect.any(String),
        detail: expect.any(String),
      });
      expect(errors === undefined || response.body.code === 'validation_failed').toBe(true);
    }
  });

  it('el contrato describe el error de todos los endpoints', async () => {
    const { body: document } = await api().get('/api/docs-json').expect(200);

    const operations = Object.values<Record<string, { responses: Record<string, unknown> }>>(document.paths).flatMap(
      (path) => Object.values(path),
    );
    expect(operations.length).toBeGreaterThan(1);
    for (const operation of operations) {
      expect(operation.responses.default).toEqual({
        description: expect.any(String),
        content: { 'application/problem+json': { schema: { $ref: '#/components/schemas/ProblemDto' } } },
      });
    }
    expect(document.components.schemas.ProblemDto.required).toEqual(['status', 'code', 'title', 'detail']);
    expect(document.components.schemas.ProblemCode.enum).toContain('not_found');
  });

  describe('pedidos desde otra página del navegador', () => {
    const body = { name: 'Nubix' };
    const json = JSON.stringify(body);

    it('acepta JSON', async () => {
      await api().post('/api/probe/echo').set('Content-Type', 'application/json; charset=utf-8').send(json).expect(201);
      await api().post('/api/probe/echo').set('Sec-Fetch-Site', 'same-origin').send(body).expect(201);
    });

    // Los tres tipos que un navegador manda a otro origen sin preguntarle antes al servidor.
    it.each([
      ['application/x-www-form-urlencoded', 'name=Nubix'],
      ['text/plain', json],
      ['multipart/form-data; boundary=x', '--x--'],
    ])('rechaza un cuerpo %s', async (type, raw) => {
      const response = await api().post('/api/probe/echo').set('Content-Type', type).send(raw).expect(415);

      expect(response.type).toBe('application/problem+json');
      expect(response.body.code).toBe('unsupported_media_type');
    });

    it('rechaza lo que manda otro sitio, tenga o no cuerpo', async () => {
      const crossSite = (test: request.Test) =>
        test.set('Sec-Fetch-Site', 'cross-site').set('Sec-Fetch-Mode', 'no-cors');

      for (const test of [api().post('/api/probe/echo').send(body), api().post('/api/probe/duplicate')]) {
        expect((await crossSite(test).expect(403)).body.code).toBe('cross_site_request');
      }
      await crossSite(api().get('/api/account')).expect(403);
    });

    it.each(['localhost:3001', 'LOCALHOST', '127.0.0.1:3226', '[::1]:3001', 'backend:3001'])(
      'atiende con el Host %s',
      async (host) => {
        await api().get('/api/account').set('Host', host).expect(200);
      },
    );

    // Con DNS rebinding, el navegador cree que es el mismo origen: el nombre del Host es lo único que lo delata.
    it.each(['evil.test', 'evil.test:3001', 'localhost.evil.test', '127.0.0.1.evil.test', 'evil.test@localhost'])(
      'no atiende con el Host %s',
      async (host) => {
        const response = await api().get('/api/account').set('Host', host).expect(403);

        expect(response.body.code).toBe('cross_site_request');
        await api().get('/api/docs').set('Host', host).set('Sec-Fetch-Mode', 'navigate').expect(403);
      },
    );

    it('rechaza un POST sin cuerpo desde otro puerto de esta máquina', async () => {
      await api().post('/api/probe/duplicate').set('Sec-Fetch-Site', 'same-site').expect(403);
    });

    it.each([
      ['http://localhost:5173', 403],
      ['http://evil.test', 403],
      ['null', 403],
      ['http://localhost:3001', 409],
    ])('en un navegador sin Sec-Fetch-Site mira el Origin: %s responde %i', async (origin, status) => {
      await api().post('/api/probe/duplicate').set('Host', 'localhost:3001').set('Origin', origin).expect(status);
    });

    it('un link desde otro sitio a la documentación funciona', async () => {
      for (const site of ['cross-site', 'same-site']) {
        await api().get('/api/docs').set('Sec-Fetch-Site', site).set('Sec-Fetch-Mode', 'navigate').expect(200);
      }
    });
  });
});
