import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

describe('Cuenta local', () => {
  let app: INestApplication;

  async function start() {
    app = await createApp();
    await app.init();
    return app;
  }

  // Cada test arranca con la base sin cuentas, como en una máquina limpia.
  beforeEach(async () => {
    const fresh = await createApp();
    await fresh.get(PrismaService).account.deleteMany();
    await fresh.close();
  });

  afterEach(async () => {
    await app?.close();
  });

  it('se crea sola en el primer arranque y GET /api/account la devuelve', async () => {
    await start();

    const response = await request(app.getHttpServer()).get('/api/account').expect(200);

    expect(response.body).toEqual({
      id: expect.stringMatching(UUID),
      createdAt: expect.stringMatching(ISO_DATE),
    });
  });

  it('sigue siendo la misma cuenta después de reiniciar', async () => {
    await start();
    const first = await request(app.getHttpServer()).get('/api/account').expect(200);
    await app.close();

    await start();
    const second = await request(app.getHttpServer()).get('/api/account').expect(200);

    expect(second.body).toEqual(first.body);
  });
});

describe('Documentación de la API (Swagger)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createApp();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('describe GET /api/account con el esquema de la cuenta', async () => {
    const response = await request(app.getHttpServer()).get('/api/docs-json').expect(200);

    const operation = response.body.paths['/api/account']?.get;
    expect(operation?.responses?.['200']?.content?.['application/json']?.schema).toEqual({
      $ref: '#/components/schemas/AccountDto',
    });
    expect(response.body.components.schemas.AccountDto.required).toEqual(['id', 'createdAt']);
  });
});
