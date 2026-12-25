import request from 'supertest';
import { createApp } from '../src/app.js';
import { ConfigError, loadConfig } from '../src/config/index.js';
import { captureOutput } from './output.js';

describe('Configuración del back', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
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

  it.each([
    'http://api.anthropic.com',
    'http://192.168.0.10:4010',
    'http://127.0.0.1.otro.test',
    'http://localhost.otro',
  ])('la API key no viaja sin cifrar: rechaza %s', (url) => {
    expect(() => loadConfig({ ...process.env, ANTHROPIC_API_URL: url })).toThrow(/ANTHROPIC_API_URL no es válida/);
  });

  it.each(['https://otra.test', 'http://127.0.0.1:4010', 'http://localhost:4010', 'http://[::1]:4010'])(
    'acepta %s, y avisa al arrancar que la API de Claude no es la de siempre',
    async (url) => {
      const output = captureOutput();

      const app = await createApp(undefined, loadConfig({ ...process.env, ANTHROPIC_API_URL: url }));
      await app.init();
      await app.close();

      expect(output.records()).toContainEqual(
        expect.objectContaining({ level: 'warn', message: expect.stringContaining('ANTHROPIC_API_URL'), origin: url }),
      );
    },
  );

  describe.each(['OPENAI_AUTH_URL', 'OPENAI_API_URL'])('%s, por donde va la sesión de ChatGPT', (variable) => {
    it.each(['http://auth.openai.com', 'http://192.168.0.10:4011', 'http://127.0.0.1.otro.test', 'auth.openai.com'])(
      'no viaja sin cifrar: rechaza %s',
      (url) => {
        expect(() => loadConfig({ ...process.env, [variable]: url })).toThrow(`${variable} no es válida`);
      },
    );

    it('acepta un servidor de esta máquina, y avisa al arrancar que no es OpenAI', async () => {
      const origin = 'http://127.0.0.1:4011';
      const output = captureOutput();

      const app = await createApp(undefined, loadConfig({ ...process.env, [variable]: origin }));
      await app.init();
      await app.close();

      expect(output.records()).toContainEqual(
        expect.objectContaining({ level: 'warn', message: expect.stringContaining(variable), origin }),
      );
    });
  });

  it('con las direcciones por defecto no avisa nada', async () => {
    const output = captureOutput();

    const app = await createApp();
    await app.init();
    await app.close();

    expect(output.all()).not.toMatch(/ANTHROPIC_API_URL|OPENAI_/);
  });

  it.each([undefined, 'pdf:3002', 'ftp://pdf'])(
    'con PDF_URL en %s no arranca y el error nombra la variable',
    (value) => {
      vi.stubEnv('PDF_URL', value);

      return expect(createApp()).rejects.toThrow(/PDF_URL .*http:\/\/pdf:3002/);
    },
  );

  it('con la configuración completa arranca', async () => {
    vi.stubEnv('PORT', '3001');
    vi.stubEnv('LOG_LEVEL', 'error');

    const app = await createApp();
    await app.init();

    await request(app.getHttpServer()).get('/api/account').expect(200);
    await app.close();
  });
});
