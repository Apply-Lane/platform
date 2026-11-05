import { AccountSchema } from '@apply-lane/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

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

  it('se crea sola en el primer arranque y GET /account la devuelve según el contrato', async () => {
    await start();

    const response = await request(app.getHttpServer()).get('/account').expect(200);

    expect(AccountSchema.parse(response.body)).toEqual(response.body);
  });

  it('sigue siendo la misma cuenta después de reiniciar', async () => {
    await start();
    const first = await request(app.getHttpServer()).get('/account').expect(200);
    await app.close();

    await start();
    const second = await request(app.getHttpServer()).get('/account').expect(200);

    expect(second.body).toEqual(first.body);
  });
});
