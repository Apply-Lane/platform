// Se corre adentro del contenedor `backend` (ver run-llm.sh). Lee pedidos por la entrada estándar y los manda con el
// `LlmClient` del back, con el proveedor y el modelo que ya están configurados. Nunca ve ni imprime la credencial.
import { NestFactory } from '@nestjs/core';
import { pathToFileURL } from 'node:url';

const load = (path) => import(pathToFileURL(`/app/dist/${path}/index.js`).href);
const [{ ConfigModule, loadConfig }, { PrismaModule }, { LlmModule, LlmClient, LlmValidationError }, { LOCAL_ACCOUNT_ID }] =
  await Promise.all([load('config'), load('prisma'), load('llm'), import('/app/dist/account/local-account-resolver.js')]);

let raw = '';
for await (const chunk of process.stdin) raw += chunk;
const requests = raw.trim().split('\n').map((line) => JSON.parse(line));

// Solo estos módulos: el `AppModule` entero, al arrancar, marca como interrumpidos los trabajos de la app que está corriendo.
class RunnerModule {}
Reflect.decorate(
  [(await import('@nestjs/common')).Module({ imports: [ConfigModule.forRoot(loadConfig()), PrismaModule, LlmModule] })],
  RunnerModule,
);
const app = await NestFactory.createApplicationContext(RunnerModule, { logger: false });
const llm = app.get(LlmClient);
try {
  for (const { id, instructions, schema, input } of requests) {
    const started = performance.now();
    try {
      const { value, provider, model, usage, durationMs, attempts } = await llm.generate({
        accountId: LOCAL_ACCOUNT_ID,
        task: 'cv.import-spike',
        instructions,
        input,
        output: {
          schema,
          parse(reply) {
            if (typeof reply !== 'object' || reply === null) throw new LlmValidationError('The reply must be an object.');
            return reply;
          },
        },
        maxOutputTokens: 16_000,
        effort: 'low',
        timeoutMs: 180_000,
      });
      console.log(JSON.stringify({ id, provider, model, usage, durationMs, attempts, value }));
    } catch (error) {
      console.log(JSON.stringify({ id, error: error.code ?? error.name, durationMs: Math.round(performance.now() - started) }));
      // Sin credencial, sin saldo o sin permiso, los demás van a fallar igual.
      if (!['invalid_output', 'output_truncated', 'refused', 'timeout'].includes(error.code)) break;
    }
  }
} finally {
  await app.close();
}
