import { writeFileSync } from 'node:fs';
import { createApp } from './app.js';
import { AppModule } from './app.module.js';
import { loadConfig } from './config/index.js';
import { buildOpenApiDocument } from './openapi-document.js';

/**
 * `npm run openapi`: escribe `openapi.json`, el contrato que lee el front
 * (`npm run api:types` en front/). No se conecta a la base: la app no se
 * inicializa, así que alcanza una URL cualquiera.
 */
const config = loadConfig({ DATABASE_URL: 'postgresql://openapi@localhost/openapi', LOG_LEVEL: 'warn' });
const app = await createApp(AppModule, config);
const document = buildOpenApiDocument(app);
writeFileSync(new URL('../openapi.json', import.meta.url), `${JSON.stringify(document, null, 2)}\n`);
await app.close();
console.log('openapi.json actualizado');
