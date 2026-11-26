import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { startAsNewAccount, type AccountApp } from './accounts.js';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

describe('Cuenta local', () => {
  let app: INestApplication;

  async function start() {
    app = await createApp();
    await app.init();
    return app;
  }

  // Cada test arranca con la base sin cuentas, como en una máquina limpia. CASCADE
  // vacía también las tablas que apuntan a accounts: con deleteMany, sus filas
  // bloquearían el borrado por la clave foránea.
  beforeEach(async () => {
    const fresh = await createApp();
    await fresh.get(PrismaService).$executeRaw`TRUNCATE TABLE accounts CASCADE`;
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

describe('Cuenta de cada pedido', () => {
  let app: INestApplication;
  let other: AccountApp;

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    other = await startAsNewAccount();
  });

  afterAll(async () => {
    await other?.app.close();
    await app?.close();
  });

  it('con dos cuentas, cada una ve solo la suya', async () => {
    const local = await request(app.getHttpServer()).get('/api/account').expect(200);
    const second = await request(other.app.getHttpServer()).get('/api/account').expect(200);

    expect(second.body.id).toBe(other.accountId);
    expect(local.body.id).toEqual(expect.stringMatching(UUID));
    expect(local.body.id).not.toBe(other.accountId);
  });

  it('un pedido no puede elegir su cuenta: cabeceras, query y cookies que nombran otra se ignoran', async () => {
    const local = await request(app.getHttpServer()).get('/api/account').expect(200);
    const id = other.accountId;

    const attempt = await request(app.getHttpServer())
      .get('/api/account')
      .query({ accountId: id, account: id, account_id: id })
      .set('X-Account-Id', id)
      .set('X-Account', id)
      .set('Authorization', `Bearer ${id}`)
      .set('Cookie', `accountId=${id}; account=${id}`)
      .expect(200);

    expect(attempt.body).toEqual(local.body);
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
