import type { INestApplication } from '@nestjs/common';
import { readFileSync } from 'node:fs';
import request from 'supertest';
import { createApp } from '../src/app.js';

const sample = (name: string) =>
  JSON.parse(readFileSync(new URL(`./fixtures/cv/${name}.json`, import.meta.url), 'utf8'));

describe('Vista previa del CV', () => {
  let app: INestApplication;
  const api = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createApp();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('la cáscara es un HTML con la tipografía embebida y sin permiso para scripts ni pedidos de red', async () => {
    const { text } = await api().get('/api/cv-preview').expect(200).expect('content-type', 'text/html; charset=utf-8');

    expect(text).toContain("default-src 'none'");
    expect(text.match(/url\(data:font\/woff2;base64,/g)).toHaveLength(2);
    expect(text).not.toMatch(/https?:/);
  });

  it('devuelve el cuerpo del papel de un documento sin guardar', async () => {
    const { body } = await api()
      .post('/api/cv-preview')
      .send({ language: 'en', content: sample('cv-en') })
      .expect(200);

    expect(body.html).toContain(sample('cv-en').contact.fullName);
    expect(body.html).toContain('>Summary</h2>');
  });

  it('rechaza un documento que no cumple el esquema', async () => {
    const { body } = await api().post('/api/cv-preview').send({ language: 'es', content: {} }).expect(400);

    expect(body.code).toBe('validation_failed');
  });
});
