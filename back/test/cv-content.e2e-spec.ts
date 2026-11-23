import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createApp } from '../src/app.js';

describe('Esquema del CV en el contrato de la API', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createApp();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('openapi.json describe el contenido del CV con todas sus secciones', async () => {
    const { body: document } = await request(app.getHttpServer()).get('/api/docs-json').expect(200);
    const schemas = document.components.schemas;

    expect(schemas.CvContentDto.required).toEqual([
      'schemaVersion',
      'contact',
      'summary',
      'experience',
      'education',
      'projects',
      'skills',
      'languages',
      'certifications',
      'customSections',
    ]);
    expect(schemas.CvContentDto.properties.experience).toEqual({
      type: 'array',
      items: { $ref: '#/components/schemas/CvExperienceDto' },
    });
    expect(schemas.CvBulletDto.properties.id).toMatchObject({ type: 'string', format: 'uuid' });
    expect(schemas.CvDateRangeDto.properties.start).toMatchObject({ nullable: true, pattern: expect.any(String) });
  });
});
