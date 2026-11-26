import { Module, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/index.js';
import { HealthModule } from '../src/health/index.js';
import { PrismaModule } from '../src/prisma/index.js';

/** Un puerto donde no escucha nadie: la base «está caída». */
const UNREACHABLE_DATABASE = 'postgresql://applylane:applylane@127.0.0.1:1/applylane';

describe('Salud del back', () => {
  let app: INestApplication;
  const api = () => request(app.getHttpServer());

  afterEach(async () => {
    await app?.close();
  });

  describe('con la base arriba', () => {
    beforeEach(async () => {
      app = await createApp();
      await app.init();
    });

    it('GET /api/health/live responde 200', async () => {
      const response = await api().get('/api/health/live').expect(200);

      expect(response.body).toEqual({ status: 'ok' });
    });

    it('GET /api/health/ready responde 200 si llega a la base', async () => {
      const response = await api().get('/api/health/ready').expect(200);

      expect(response.body).toEqual({ status: 'ok' });
    });

    it('los endpoints de salud no figuran en el contrato que usa el front', async () => {
      const { body: document } = await api().get('/api/docs-json').expect(200);

      expect(Object.keys(document.paths)).toContain('/api/account');
      expect(Object.keys(document.paths).filter((path) => path.includes('health'))).toEqual([]);
    });
  });

  describe('con la base caída', () => {
    // Sin el módulo de la cuenta, que crea la cuenta local al arrancar y con la base caída no arrancaría.
    @Module({ imports: [PrismaModule, HealthModule] })
    class HealthOnly {}

    beforeEach(async () => {
      app = await createApp(HealthOnly, loadConfig({ DATABASE_URL: UNREACHABLE_DATABASE, LOG_LEVEL: 'fatal' }));
      await app.init();
    });

    it('GET /api/health/ready responde 503 con la forma de error de la API', async () => {
      const response = await api().get('/api/health/ready').expect(503);

      expect(response.headers['content-type']).toMatch(/^application\/problem\+json/);
      expect(response.body).toMatchObject({ status: 503, code: 'service_unavailable' });
      expect(response.text).not.toMatch(/ECONNREFUSED|127\.0\.0\.1|postgresql:/);
    });

    it('GET /api/health/live sigue respondiendo 200: el proceso está vivo', async () => {
      await api().get('/api/health/live').expect(200);
    });
  });
});
