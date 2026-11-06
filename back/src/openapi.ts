import { writeFileSync } from 'node:fs';
import { createApp } from './app.js';
import { buildOpenApiDocument } from './openapi-document.js';

/**
 * `npm run openapi`: escribe `openapi.json`, el contrato que lee el front
 * (`npm run api:types` en front/). No se conecta a la base: la app no se
 * inicializa.
 */
process.env.DATABASE_URL ??= 'postgresql://openapi@localhost/openapi';
const app = await createApp();
const document = buildOpenApiDocument(app);
writeFileSync(new URL('../openapi.json', import.meta.url), `${JSON.stringify(document, null, 2)}\n`);
await app.close();
console.log('openapi.json actualizado');
