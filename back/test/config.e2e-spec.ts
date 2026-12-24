import request from 'supertest';
import { createApp } from '../src/app.js';
import { ConfigError } from '../src/config/index.js';

describe('Configuración del back', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('sin DATABASE_URL el back no arranca y el error nombra la variable', async () => {
    vi.stubEnv('DATABASE_URL', undefined);

    const failure = createApp();

    await expect(failure).rejects.toBeInstanceOf(ConfigError);
    await expect(failure).rejects.toThrow(/DATABASE_URL falta/);
  });

  it('nombra cada variable inválida, todas juntas', async () => {
    vi.stubEnv('DATABASE_URL', 'mysql://localhost/applylane');
    vi.stubEnv('PORT', 'tres mil');
    vi.stubEnv('LOG_LEVEL', 'info');
    vi.stubEnv('ANTHROPIC_API_URL', 'api.anthropic.com');

    const failure = await createApp().catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(ConfigError);
    expect((failure as ConfigError).variables).toEqual(['DATABASE_URL', 'PORT', 'LOG_LEVEL', 'ANTHROPIC_API_URL']);
    expect((failure as ConfigError).message).toMatch(
      /LOG_LEVEL no es válida: tiene que ser uno de verbose, debug, log, warn, error, fatal/,
    );
  });

  it('con la configuración completa arranca', async () => {
    vi.stubEnv('PORT', '3001');
    vi.stubEnv('LOG_LEVEL', 'error');

    const app = await createApp();
    await app.init();

    await request(app.getHttpServer()).get('/api/account').expect(200);
    await app.close();
  });
});
