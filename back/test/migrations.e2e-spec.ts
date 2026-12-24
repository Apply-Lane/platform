import { PrismaPg } from '@prisma/adapter-pg';
import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '../src/generated/prisma/client.js';

const FOLDER = fileURLToPath(new URL('../prisma/migrations/', import.meta.url));
const CHATGPT = '20261224212026_chatgpt_connection';
const NAMES = readdirSync(FOLDER, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map(({ name }) => name)
  .sort();

describe('Migrar una base con datos', () => {
  const schema = `migrations_${randomUUID().replaceAll('-', '')}`;
  let database: PrismaClient;

  async function apply(names: string[]) {
    for (const name of names) {
      const statements = readFileSync(`${FOLDER}${name}/migration.sql`, 'utf8').split(/;\s*$/m);
      for (const each of statements.filter((text) => text.trim())) await database.$executeRawUnsafe(each);
    }
  }

  beforeEach(async () => {
    const connection = { connectionString: process.env.DATABASE_URL, options: `-c search_path=${schema}` };
    database = new PrismaClient({ adapter: new PrismaPg(connection) });
    await database.$executeRawUnsafe(`CREATE SCHEMA ${schema}`);
  });

  afterEach(async () => {
    await database.$executeRawUnsafe(`DROP SCHEMA ${schema} CASCADE`);
    await database.$disconnect();
  });

  it('la API key que ya estaba guardada sigue siendo la que se usa', async () => {
    const accountId = randomUUID();
    await apply(NAMES.slice(0, NAMES.indexOf(CHATGPT)));
    await database.$executeRawUnsafe(`INSERT INTO accounts (id) VALUES ('${accountId}')`);
    await database.$executeRawUnsafe(
      `INSERT INTO llm_settings (account_id, provider, model, model_name, credential, checked_at, updated_at)
       VALUES ('${accountId}', 'anthropic', 'claude-test-large', 'Claude Prueba', '\\x0102', now(), now())`,
    );

    await apply(NAMES.slice(NAMES.indexOf(CHATGPT)));

    expect(
      await database.$queryRawUnsafe('SELECT provider::text, model, credential_type::text FROM llm_settings'),
    ).toEqual([{ provider: 'anthropic', model: 'claude-test-large', credential_type: 'api_key' }]);
    const [{ credential }] = await database.$queryRawUnsafe<{ credential: Uint8Array }[]>(
      'SELECT credential FROM llm_settings',
    );
    expect([...credential]).toEqual([1, 2]);
  });
});
