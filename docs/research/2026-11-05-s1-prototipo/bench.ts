import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import ts from 'typescript';
import { PrismaPg } from '@prisma/adapter-pg';
import { canonicalJson, RevisionConflict, sha256, type CvContent, type CvStore } from './cv.js';
import { DocumentCvStore } from './a/store.js';
import { TablesCvStore } from './b/store.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const PG = process.env.S1_PG ?? 'postgresql://applylane:applylane@localhost:5432';
const RUNS = 50;
const WARMUP = 5;
const SIZE_SAMPLE = 100;
const FIXTURES = { es: 'cv-es.json', en: 'cv-en.json' } as const;
const WORK = join(HERE, '.work');

type Store = CvStore & { resolve(cvId: string, elementId: string): Promise<Record<string, unknown> | undefined> };
type Variant = { key: 'A' | 'B' | 'B+joins'; db: string; store: Store; prisma: { $disconnect(): Promise<void> } };
type Measure = { statements: number[]; median: number; p95: number };

let statements = 0;
const originalQuery = pg.Client.prototype.query;
(pg.Client.prototype as unknown as { query: (...args: unknown[]) => unknown }).query = function (this: unknown, ...args: unknown[]) {
  statements++;
  return (originalQuery as (...a: unknown[]) => unknown).apply(this, args);
};

const fixtures = Object.fromEntries(
  Object.entries(FIXTURES).map(([k, f]) => [k, JSON.parse(readFileSync(join(HERE, '../../../back/test/fixtures/cv', f), 'utf8')) as CvContent]),
) as Record<keyof typeof FIXTURES, CvContent>;

function prisma(args: string[], env: Record<string, string>) {
  const result = spawnSync(join(HERE, 'node_modules/.bin/prisma'), args, {
    cwd: HERE,
    env: { ...process.env, CHECKPOINT_DISABLE: '1', ...env },
    encoding: 'utf8',
  });
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

async function sql<T = Record<string, unknown>>(db: string, text: string, values: unknown[] = []): Promise<T[]> {
  const client = new pg.Client({ connectionString: `${PG}/${db}` });
  await client.connect();
  try {
    return (await client.query(text, values)).rows as T[];
  } finally {
    await client.end();
  }
}

async function sqlError(db: string, text: string, values: unknown[] = []): Promise<string | null> {
  try {
    await sql(db, text, values);
    return null;
  } catch (e) {
    return (e as Error).message;
  }
}

function freshIds<T>(value: T): T {
  if (Array.isArray(value)) return value.map(freshIds) as T;
  if (value && typeof value === 'object')
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, k === 'id' ? randomUUID() : freshIds(v)])) as T;
  return value;
}

function withoutIds(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutIds);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).filter(([k]) => k !== 'id').map(([k, v]) => [k, withoutIds(v)]));
  return value;
}

function ids(value: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(value)) value.forEach((v) => ids(v, out));
  else if (value && typeof value === 'object')
    for (const [k, v] of Object.entries(value)) k === 'id' ? out.add(v as string) : ids(v, out);
  return out;
}

function reordered(content: CvContent): CvContent {
  const copy = structuredClone(content);
  copy.experience = copy.experience.reverse().map((e) => ({ ...e, bullets: e.bullets.reverse() }));
  return copy;
}

async function counted<T>(fn: () => Promise<T>): Promise<{ value: T; statements: number }> {
  const before = statements;
  const value = await fn();
  return { value, statements: statements - before };
}

function percentile(sorted: number[], p: number): number {
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)];
}

async function measure(prepare: (i: number) => Promise<() => Promise<unknown>>): Promise<Measure> {
  const times: number[] = [];
  const counts = new Set<number>();
  for (let i = 0; i < WARMUP + RUNS; i++) {
    const run = await prepare(i);
    const before = statements;
    const t0 = performance.now();
    await run();
    const elapsed = performance.now() - t0;
    if (i >= WARMUP) {
      times.push(elapsed);
      counts.add(statements - before);
    }
  }
  times.sort((a, b) => a - b);
  return { statements: [...counts].sort((a, b) => a - b), median: percentile(times, 50), p95: percentile(times, 95) };
}

async function setup(): Promise<Variant[]> {
  rmSync(WORK, { recursive: true, force: true });
  mkdirSync(join(WORK, 'b-joins'), { recursive: true });
  for (const db of ['s1_proto_a', 's1_proto_b']) {
    await sql('postgres', `DROP DATABASE IF EXISTS ${db} WITH (FORCE)`);
    await sql('postgres', `CREATE DATABASE ${db}`);
  }
  for (const [option, db] of [['a', 's1_proto_a'], ['b', 's1_proto_b']]) {
    const deploy = prisma(['migrate', 'deploy', '--config', `${option}/prisma.config.ts`], { DATABASE_URL: `${PG}/${db}` });
    if (deploy.status !== 0) throw new Error(deploy.output);
  }
  const schema = readFileSync(join(HERE, 'b/schema.prisma'), 'utf8')
    .replace('output              = "../generated/b"', 'output              = "../../generated/b-joins"\n  previewFeatures     = ["relationJoins"]');
  writeFileSync(join(WORK, 'b-joins/schema.prisma'), schema);
  writeFileSync(join(WORK, 'b-joins/prisma.config.ts'), "import { defineConfig } from 'prisma/config';\nexport default defineConfig({ schema: 'schema.prisma' });\n");
  const generate = prisma(['generate', '--config', '.work/b-joins/prisma.config.ts'], {});
  if (generate.status !== 0) throw new Error(generate.output);

  const { PrismaClient: ClientA } = await import('./generated/a/client.js');
  const { PrismaClient: ClientB } = await import('./generated/b/client.js');
  const { PrismaClient: ClientBJoins } = await import('./generated/b-joins/client.js');
  const adapter = (db: string) => new PrismaPg({ connectionString: `${PG}/${db}` });
  const a = new ClientA({ adapter: adapter('s1_proto_a') });
  const b = new ClientB({ adapter: adapter('s1_proto_b') });
  const bj = new ClientBJoins({ adapter: adapter('s1_proto_b') });
  return [
    { key: 'A', db: 's1_proto_a', store: new DocumentCvStore(a), prisma: a },
    { key: 'B', db: 's1_proto_b', store: new TablesCvStore(b), prisma: b },
    { key: 'B+joins', db: 's1_proto_b', store: new TablesCvStore(bj as unknown as InstanceType<typeof ClientB>), prisma: bj },
  ];
}

async function checks(v: Variant, x: CvContent) {
  const s = v.store;
  const y = freshIds(x);
  const baseId = await s.createBase(y);
  const roundTrip = await s.read(baseId);
  assert.deepStrictEqual(roundTrip.content, y, `${v.key}: round trip`);

  const bullet = y.experience[0].bullets[2];
  const job = y.experience[1];
  const versionId = await s.deriveVersion(baseId);
  const resolvedAfterDerive = await counted(() => s.resolve(versionId, bullet.id));
  assert.equal(resolvedAfterDerive.value?.text, bullet.text, `${v.key}: identity after derive`);
  const version = await s.read(versionId);
  const versionKeepsIds = [...ids(y)].every((id) => ids(version.content).has(id));
  assert.deepStrictEqual(withoutIds(version.content), withoutIds(y), `${v.key}: version content`);

  const moved = reordered(version.content);
  const revision = await s.save(versionId, moved, version.revision);
  const afterSave = await s.read(versionId);
  assert.deepStrictEqual(afterSave.content, moved, `${v.key}: diff save`);
  assert.deepStrictEqual(ids(afterSave.content), ids(version.content), `${v.key}: ids stable across save`);
  const resolvedAfterSave = await counted(() => s.resolve(versionId, bullet.id));
  assert.equal(resolvedAfterSave.value?.text, bullet.text, `${v.key}: identity after reorder save`);

  const conflict = await s.save(versionId, moved, version.revision).then(() => null, (e: unknown) => e);
  assert.ok(conflict instanceof RevisionConflict, `${v.key}: stale revision must conflict`);

  const jobInVersion = await s.resolve(versionId, job.id);
  await s.editElement(versionId, { itemId: resolvedAfterSave.value!.id as string }, 'Bullet editado');
  await s.editElement(versionId, { itemId: jobInVersion!.id as string, field: 'role' }, 'Rol editado');
  const edited = await s.read(versionId);
  const editedJob = edited.content.experience.find((e) => e.id === jobInVersion!.id)!;
  assert.equal(editedJob.role, 'Rol editado', `${v.key}: edit role`);
  assert.ok(edited.content.experience.some((e) => e.bullets.some((b) => b.id === resolvedAfterSave.value!.id && b.text === 'Bullet editado')));
  assert.equal(edited.revision, revision + 2, `${v.key}: edits bump revision`);
  assert.deepStrictEqual((await s.read(baseId)).content, y, `${v.key}: base untouched by version edits`);

  const submittedId = await s.freezeSubmitted(versionId);
  const submitted = await s.readSubmitted(submittedId);
  assert.deepStrictEqual(withoutIds(submitted), withoutIds(edited.content), `${v.key}: submitted equals version`);
  const submittedKeepsIds = ids(submitted).size === ids(edited.content).size && [...ids(submitted)].every((id) => ids(edited.content).has(id));

  const attempts: Record<string, string | null> =
    v.key === 'A'
      ? {
          'UPDATE SubmittedCv.content': await sqlError(v.db, `UPDATE "SubmittedCv" SET content = jsonb_set(content, '{summary,text}', '"cambiado"') WHERE id = $1`, [submittedId]),
          'DELETE SubmittedCv': await sqlError(v.db, `DELETE FROM "SubmittedCv" WHERE id = $1`, [submittedId]),
        }
      : {
          'UPDATE ExperienceBullet.text': await sqlError(v.db, `UPDATE "ExperienceBullet" SET text = 'cambiado' WHERE "cvId" = $1`, [submittedId]),
          'UPDATE CvContact.location': await sqlError(v.db, `UPDATE "CvContact" SET location = 'otra' WHERE "cvId" = $1`, [submittedId]),
          'INSERT ExperienceBullet': await sqlError(
            v.db,
            `INSERT INTO "ExperienceBullet" (id, "cvId", "experienceId", position, text) SELECT gen_random_uuid(), "cvId", id, 99, 'nuevo' FROM "Experience" WHERE "cvId" = $1 LIMIT 1`,
            [submittedId],
          ),
          'DELETE Skill': await sqlError(v.db, `DELETE FROM "Skill" WHERE "cvId" = $1`, [submittedId]),
          'UPDATE Cv.frozenAt = NULL': await sqlError(v.db, `UPDATE "Cv" SET "frozenAt" = NULL WHERE id = $1`, [submittedId]),
          'store.save() sobre el enviado': await s.save(submittedId, submitted, 0).then(() => null, (e: Error) => e.message.split('\n').filter(Boolean).at(-1) ?? e.message),
        };
  assert.deepStrictEqual(await s.readSubmitted(submittedId), submitted, `${v.key}: submitted unchanged after attempts`);
  return {
    roundTrip: true,
    diffSave: true,
    versionKeepsIds,
    submittedKeepsIds,
    resolveStatements: { afterDerive: resolvedAfterDerive.statements, afterReorderSave: resolvedAfterSave.statements },
    immutability: Object.fromEntries(Object.entries(attempts).map(([k, msg]) => [k, msg === null ? 'ACEPTADO' : `rechazado: ${msg}`])),
    ids: { baseId, versionId, submittedId },
  };
}

async function performanceOf(v: Variant, x: CvContent) {
  const s = v.store;
  const contents = Array.from({ length: WARMUP + RUNS }, () => freshIds(x));
  const baseId = await s.createBase(freshIds(x));
  const versionId = await s.deriveVersion(baseId);
  const submittedId = await s.freezeSubmitted(versionId);
  const editableId = await s.createBase(freshIds(x));
  let state = await s.read(editableId);
  const original = state.content;
  const target = original.experience[0].bullets[2];

  return {
    createBase: await measure(async (i) => () => s.createBase(contents[i])),
    read: await measure(async () => () => s.read(baseId)),
    'save (1 bullet)': await measure(async (i) => {
      const next = structuredClone(state.content);
      next.experience.flatMap((e) => e.bullets).find((b) => b.id === target.id)!.text = `${target.text} (${i})`;
      return async () => {
        state = { content: next, revision: await s.save(editableId, next, state.revision) };
      };
    }),
    'save (reordena)': await measure(async (i) => {
      const next = i % 2 === 0 ? reordered(original) : structuredClone(original);
      return async () => {
        state = { content: next, revision: await s.save(editableId, next, state.revision) };
      };
    }),
    editElement: await measure(async (i) => () => s.editElement(editableId, { itemId: target.id }, `${target.text} [${i}]`)),
    deriveVersion: await measure(async () => () => s.deriveVersion(baseId)),
    freezeSubmitted: await measure(async () => () => s.freezeSubmitted(versionId)),
    readSubmitted: await measure(async () => () => s.readSubmitted(submittedId)),
  };
}

const A_TABLES = ['Cv', 'SubmittedCv'];
const B_TABLES = [
  'Cv', 'CvContact', 'ContactLink', 'CvSummary', 'Experience', 'ExperienceBullet', 'Education', 'EducationBullet', 'SkillGroup', 'Skill',
  'Project', 'ProjectBullet', 'LanguageItem', 'Certification', 'CustomSection', 'CustomSectionItem', 'CustomSectionBullet',
];

async function totalSize(db: string, tables: string[]): Promise<number> {
  const [row] = await sql<{ bytes: string }>(db, `SELECT sum(pg_total_relation_size(quote_ident(t)))::bigint AS bytes FROM unnest($1::text[]) t`, [tables]);
  return Number(row.bytes);
}

async function storage(v: Variant, x: CvContent) {
  const id = await v.store.createBase(freshIds(x));
  let rowBytes: Record<string, number>;
  if (v.key === 'A') {
    const [r] = await sql<{ column: number; text: number; row: number }>(
      v.db,
      `SELECT pg_column_size(content) AS column, octet_length(content::text) AS text, pg_column_size(c.*) AS row FROM "Cv" c WHERE id = $1`,
      [id],
    );
    rowBytes = { 'content (pg_column_size)': r.column, 'content como texto': r.text, 'fila Cv completa': r.row, filas: 1 };
  } else {
    rowBytes = { filas: 0, bytes: 0 };
    for (const t of B_TABLES) {
      const [r] = await sql<{ n: string; bytes: string | null }>(
        v.db,
        `SELECT count(*) AS n, sum(pg_column_size(t.*)) AS bytes FROM "${t}" t WHERE ${t === 'Cv' ? 'id' : '"cvId"'} = $1`,
        [id],
      );
      rowBytes.filas += Number(r.n);
      rowBytes.bytes += Number(r.bytes ?? 0);
    }
  }
  const tables = v.key === 'A' ? A_TABLES : B_TABLES;
  await sql(v.db, 'VACUUM ANALYZE');
  const before = await totalSize(v.db, tables);
  for (let i = 0; i < SIZE_SAMPLE; i++) await v.store.createBase(freshIds(x));
  await sql(v.db, 'VACUUM ANALYZE');
  const after = await totalSize(v.db, tables);
  return { rowBytes, relationGrowthPerCv: Math.round((after - before) / SIZE_SAMPLE) };
}

function nonBlank(text: string): number {
  return text.split('\n').filter((l) => l.trim() !== '').length;
}

function codeSize(files: string[], operations: string[]) {
  const decls = new Map<string, { lines: number; refs: Set<string> }>();
  let total = 0;
  for (const file of files) {
    const text = readFileSync(join(HERE, file), 'utf8');
    total += nonBlank(text);
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
    const refsOf = (node: ts.Node) => {
      const refs = new Set<string>();
      const visit = (n: ts.Node) => {
        if (ts.isIdentifier(n)) refs.add(n.text);
        ts.forEachChild(n, visit);
      };
      visit(node);
      return refs;
    };
    const add = (name: string, node: ts.Node) => decls.set(name, { lines: nonBlank(node.getText(source)), refs: refsOf(node) });
    for (const stmt of source.statements) {
      if (ts.isFunctionDeclaration(stmt) && stmt.name) add(stmt.name.text, stmt);
      else if (ts.isTypeAliasDeclaration(stmt)) add(stmt.name.text, stmt);
      else if (ts.isVariableStatement(stmt)) for (const d of stmt.declarationList.declarations) add(d.name.getText(source), stmt);
      else if (ts.isClassDeclaration(stmt))
        for (const m of stmt.members) if ((ts.isMethodDeclaration(m) || ts.isConstructorDeclaration(m)) && m.name) add(m.name.getText(source), m);
    }
  }
  const reach = (name: string, seen = new Set<string>()): Set<string> => {
    if (seen.has(name) || !decls.has(name)) return seen;
    seen.add(name);
    for (const r of decls.get(name)!.refs) if (r !== name) reach(r, seen);
    return seen;
  };
  const perOperation = Object.fromEntries(
    operations.map((op) => {
      const all = reach(op);
      return [op, { own: decls.get(op)?.lines ?? 0, withHelpers: [...all].reduce((sum, n) => sum + decls.get(n)!.lines, 0) }];
    }),
  );
  return { totalLines: total, perOperation };
}

function schemaSize(option: 'a' | 'b') {
  const schema = readFileSync(join(HERE, option, 'schema.prisma'), 'utf8');
  const migration = readFileSync(join(HERE, option, 'migrations/20261122000001_init/migration.sql'), 'utf8');
  return {
    models: (schema.match(/^model /gm) ?? []).length,
    schemaLines: nonBlank(schema),
    migrationLines: nonBlank(migration),
    triggerLines: nonBlank(migration.slice(migration.indexOf('CREATE FUNCTION'))),
  };
}

async function migrationA(v: Variant, submitted: Record<string, string>, baseId: string) {
  const fingerprint = async () =>
    (await sql<{ md5: string; n: number }>(v.db, `SELECT md5(string_agg(content::text, ',' ORDER BY id)) AS md5, count(*)::int AS n FROM "SubmittedCv"`))[0];
  const snapshot = async (id: string) =>
    (
      await sql<{ schemaVersion: number; bytes: number; dbSha256: string; contentSha256: string }>(
        v.db,
        `SELECT "schemaVersion", pg_column_size(content) AS bytes, encode(sha256(convert_to(content::text, 'UTF8')), 'hex') AS "dbSha256", "contentSha256" FROM "SubmittedCv" WHERE id = $1`,
        [id],
      )
    )[0];
  const allBefore = await fingerprint();
  const before = Object.fromEntries(await Promise.all(Object.entries(submitted).map(async ([k, id]) => [k, await snapshot(id)])));
  const { PrismaClient } = await import('./generated/a/client.js');
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `${PG}/${v.db}` }) });
  const v2 = new DocumentCvStore(db, 2);
  const readV2 = Object.fromEntries(
    await Promise.all(Object.entries(submitted).map(async ([k, id]) => [k, { schemaVersion: (await v2.readSubmitted(id)).schemaVersion, location: (await v2.readSubmitted(id)).contact.location }])),
  );
  const timing = { v1: await measure(async () => () => v.store.readSubmitted(submitted.es)), v2: await measure(async () => () => v2.readSubmitted(submitted.es)) };
  const after = Object.fromEntries(await Promise.all(Object.entries(submitted).map(async ([k, id]) => [k, await snapshot(id)])));
  const raw = await db.submittedCv.findUniqueOrThrow({ where: { id: submitted.es } });
  const hashStillMatches = sha256(canonicalJson(raw.content)) === raw.contentSha256;
  const base = await v2.read(baseId);
  await v2.save(baseId, base.content, base.revision);
  const [baseRow] = await sql<{ schemaVersion: number; location: unknown }>(v.db, `SELECT "schemaVersion", content->'contact'->'location' AS location FROM "Cv" WHERE id = $1`, [baseId]);
  const allAfter = await fingerprint();
  await db.$disconnect();
  return {
    readSubmittedV2: readV2,
    storedBefore: before,
    storedAfter: after,
    storedUnchanged: canonicalJson(before) === canonicalJson(after),
    allSubmittedUnchanged: allBefore.md5 === allAfter.md5,
    submittedRows: allAfter.n,
    contentSha256StillMatches: hashStillMatches,
    lazyWriteOfBase: baseRow,
    readSubmittedMs: { v1: timing.v1, v2: timing.v2 },
  };
}

async function migrationB(v: Variant, submittedEs: string) {
  const contact = async () =>
    (await sql(v.db, `SELECT row_to_json(c) AS row FROM "CvContact" c WHERE "cvId" = $1`, [submittedEs]))[0]?.row;
  const frozenXmin = async () =>
    new Map(
      (
        await sql<{ cvId: string; xmin: string }>(
          v.db,
          `SELECT c."cvId", c.xmin::text AS xmin FROM "CvContact" c JOIN "Cv" v ON v.id = c."cvId" WHERE v."frozenAt" IS NOT NULL`,
        )
      ).map((r) => [r.cvId, r.xmin]),
    );
  const columns = async () =>
    (await sql<{ column_name: string }>(v.db, `SELECT column_name FROM information_schema.columns WHERE table_name = 'CvContact' ORDER BY ordinal_position`)).map((r) => r.column_name);
  const migrations = async () =>
    sql(v.db, `SELECT migration_name, finished_at IS NOT NULL AS finished, rolled_back_at IS NOT NULL AS rolled_back, applied_steps_count FROM _prisma_migrations ORDER BY started_at`);
  const attemptDir = (name: string, migration: string) => {
    const dir = join(WORK, name);
    cpSync(join(HERE, 'b/migrations'), dir, { recursive: true });
    cpSync(join(HERE, 'b/migrations-v2', migration), join(dir, migration), { recursive: true });
    return dir;
  };
  const env = (dir: string) => ({ DATABASE_URL: `${PG}/${v.db}`, S1_MIGRATIONS: dir });
  const deploy = (dir: string) => prisma(['migrate', 'deploy', '--config', 'b/prisma.config.ts'], env(dir));
  const errorLines = (output: string) => output.split('\n').filter((l) => /^Error: P\d{4}|^ERROR:/.test(l.trim())).map((l) => l.trim());

  const xminBefore = await frozenXmin();
  const before = { submittedCvs: xminBefore.size, contact: await contact(), columns: await columns() };

  const strict = '20261122000002_contact_location_v2';
  const dir1 = attemptDir('b-attempt-1', strict);
  const deploy1 = deploy(dir1);
  const attempt1 = { migration: strict, exitCode: deploy1.status, errors: errorLines(deploy1.output), columnsAfter: await columns(), migrations: await migrations() };
  const redeploy = deploy(dir1);
  const manualRevert = `ALTER TABLE "CvContact" DROP COLUMN "city", DROP COLUMN "country"`;
  await sql(v.db, manualRevert);
  const resolve = prisma(['migrate', 'resolve', '--rolled-back', strict, '--config', 'b/prisma.config.ts'], env(dir1));

  const disabling = '20261122000003_contact_location_v2_disable_trigger';
  const deploy2 = deploy(attemptDir('b-attempt-2', disabling));
  const xminAfter = await frozenXmin();
  const [trigger] = await sql<{ tgenabled: string }>(v.db, `SELECT tgenabled FROM pg_trigger WHERE tgname = 'CvContact_frozen'`);
  const attempt2 = {
    migration: disabling,
    exitCode: deploy2.status,
    errors: errorLines(deploy2.output),
    columnsAfter: await columns(),
    contactAfter: await contact(),
    submittedContactRowsRewritten: [...xminBefore].filter(([id, xmin]) => xminAfter.get(id) !== xmin).length,
    triggerEnabledAfter: trigger?.tgenabled,
    migrations: await migrations(),
  };
  const readWithV1Client = await v.store.readSubmitted(submittedEs).then(
    () => 'ok',
    (e: Error) => e.message.split('\n').filter(Boolean).at(-1),
  );
  return {
    before,
    attempt1,
    redeployWithoutResolve: { exitCode: redeploy.status, errors: errorLines(redeploy.output) },
    manualRevert,
    resolveRolledBack: { exitCode: resolve.status },
    attempt2,
    readSubmittedWithV1Client: readWithV1Client,
  };
}

const ms = (n: number) => n.toFixed(2);
const stmts = (m: Measure) => (m.statements.length === 1 ? String(m.statements[0]) : `${m.statements[0]}–${m.statements.at(-1)}`);

async function main() {
  const variants = await setup();
  const results: Record<string, unknown> = { runs: RUNS, warmup: WARMUP, sizeSample: SIZE_SAMPLE, postgres: (await sql('postgres', 'SHOW server_version'))[0] };
  const correctness: Record<string, Record<string, Awaited<ReturnType<typeof checks>>>> = {};
  const perf: Record<string, Record<string, Awaited<ReturnType<typeof performanceOf>>>> = {};
  const sizes: Record<string, Record<string, Awaited<ReturnType<typeof storage>>>> = {};
  for (const v of variants.filter((v) => v.key !== 'B+joins')) {
    sizes[v.key] = {};
    for (const [name, x] of Object.entries(fixtures)) sizes[v.key][name] = await storage(v, x);
  }
  for (const v of variants) {
    correctness[v.key] = {};
    perf[v.key] = {};
    for (const [name, x] of Object.entries(fixtures)) {
      correctness[v.key][name] = await checks(v, x);
      perf[v.key][name] = await performanceOf(v, x);
    }
  }
  results.correctness = correctness;
  results.performance = perf;
  results.storage = sizes;
  const ops = ['createBase', 'read', 'save', 'editElement', 'deriveVersion', 'freezeSubmitted', 'readSubmitted', 'resolve'];
  results.code = {
    A: { ...codeSize(['a/store.ts', 'a/upgrade.ts'], ops), upgradeLines: nonBlank(readFileSync(join(HERE, 'a/upgrade.ts'), 'utf8')), schema: schemaSize('a') },
    B: { ...codeSize(['b/store.ts'], ops), schema: schemaSize('b') },
  };

  const submittedA = { es: correctness.A.es.ids.submittedId, en: correctness.A.en.ids.submittedId };
  results.migrationA = await migrationA(variants[0], submittedA, correctness.A.es.ids.baseId);
  results.migrationB = await migrationB(variants[1], correctness.B.es.ids.submittedId);
  for (const v of variants) await v.prisma.$disconnect();

  writeFileSync(join(HERE, 'results.json'), `${JSON.stringify(results, null, 2)}\n`);
  report(results);
}

function report(r: Record<string, any>) {
  const out: string[] = [];
  out.push(`PostgreSQL ${r.postgres.server_version}, ${r.runs} corridas por operación tras ${r.warmup} de calentamiento. Sentencias = round trips al driver pg, incluye BEGIN/COMMIT.`, '');
  for (const fixture of Object.keys(FIXTURES)) {
    out.push(`### cv-${fixture}.json`, '', '| Operación | A: sent. | A: mediana / p95 ms | B: sent. | B: mediana / p95 ms | B+joins: sent. | B+joins: mediana / p95 ms |', '|---|---:|---:|---:|---:|---:|---:|');
    for (const op of Object.keys(r.performance.A[fixture])) {
      const cells = ['A', 'B', 'B+joins'].map((k) => {
        const m: Measure = r.performance[k][fixture][op];
        return `${stmts(m)} | ${ms(m.median)} / ${ms(m.p95)}`;
      });
      out.push(`| ${op} | ${cells.join(' | ')} |`);
    }
    out.push('');
  }
  out.push('### Almacenamiento por CV', '', '| CV | A: content (pg_column_size) | A: JSON como texto | A: crecimiento por CV | B: filas | B: bytes de filas | B: crecimiento por CV |', '|---|---:|---:|---:|---:|---:|---:|');
  for (const fixture of Object.keys(FIXTURES)) {
    const a = r.storage.A[fixture];
    const b = r.storage.B[fixture];
    out.push(`| ${fixture} | ${a.rowBytes['content (pg_column_size)']} | ${a.rowBytes['content como texto']} | ${a.relationGrowthPerCv} | ${b.rowBytes.filas} | ${b.rowBytes.bytes} | ${b.relationGrowthPerCv} |`);
  }
  out.push('', '### Líneas no vacías de implementación (propias / con helpers alcanzables)', '', '| Operación | A | B |', '|---|---:|---:|');
  for (const op of Object.keys(r.code.A.perOperation)) {
    const cell = (k: string) => `${r.code[k].perOperation[op].own} / ${r.code[k].perOperation[op].withHelpers}`;
    out.push(`| ${op} | ${cell('A')} | ${cell('B')} |`);
  }
  out.push(`| archivo store.ts completo | ${r.code.A.totalLines} (+ upgrade.ts ${r.code.A.upgradeLines}) | ${r.code.B.totalLines} |`);
  out.push(`| schema.prisma: modelos / líneas | ${r.code.A.schema.models} / ${r.code.A.schema.schemaLines} | ${r.code.B.schema.models} / ${r.code.B.schema.schemaLines} |`);
  out.push(`| migración inicial: líneas / de triggers | ${r.code.A.schema.migrationLines} / ${r.code.A.schema.triggerLines} | ${r.code.B.schema.migrationLines} / ${r.code.B.schema.triggerLines} |`, '');
  out.push('### Identidad e inmutabilidad', '');
  for (const k of ['A', 'B']) {
    for (const fixture of Object.keys(FIXTURES)) {
      const c = r.correctness[k][fixture];
      out.push(`- ${k} ${fixture}: round trip OK, diff save OK, la versión conserva los ids del base: ${c.versionKeepsIds}, el enviado conserva los ids de la versión: ${c.submittedKeepsIds}, sentencias para resolver un id del base en la versión: ${c.resolveStatements.afterDerive} (tras reordenar: ${c.resolveStatements.afterReorderSave}).`);
      for (const [attempt, outcome] of Object.entries(c.immutability)) out.push(`  - ${attempt}: ${outcome}`);
    }
  }
  const a = r.migrationA;
  const b = r.migrationB;
  const shaOf = (x: Record<string, any>) => Object.entries(x).map(([k, s]) => `${k} ${s.bytes} B sha256(db) ${s.dbSha256.slice(0, 12)}…`).join(', ');
  const timing = (m: Measure) => `${ms(m.median)} / ${ms(m.p95)} ms`;
  out.push('', '### Migración v1 → v2 de contact.location', '');
  out.push(`- A: readSubmitted con upgrade al leer devuelve ${Object.entries(a.readSubmittedV2).map(([k, x]: [string, any]) => `${k} v${x.schemaVersion} ${JSON.stringify(x.location)}`).join('; ')}.`);
  out.push(`  - Bytes guardados antes: ${shaOf(a.storedBefore)}. Después: ${shaOf(a.storedAfter)}. Sin cambios: ${a.storedUnchanged}. Los ${a.submittedRows} CVs enviados sin cambios: ${a.allSubmittedUnchanged}. contentSha256 sigue coincidiendo: ${a.contentSha256StillMatches}.`);
  out.push(`  - CV base leído en v2 y guardado (escritura perezosa): schemaVersion ${a.lazyWriteOfBase.schemaVersion}, location ${JSON.stringify(a.lazyWriteOfBase.location)}.`);
  out.push(`  - readSubmitted mediana / p95: v1 ${timing(a.readSubmittedMs.v1)}, v2 con upgrade ${timing(a.readSubmittedMs.v2)}.`);
  out.push(`- B: ${b.before.submittedCvs} CVs enviados congelados antes de migrar.`);
  out.push(`  - Intento 1 (${b.attempt1.migration}): exit ${b.attempt1.exitCode}, ${b.attempt1.errors.join(' / ')}. Columnas de CvContact después: ${b.attempt1.columnsAfter.join(', ')}. En _prisma_migrations queda sin terminar: ${b.attempt1.migrations.filter((m: any) => !m.finished).map((m: any) => m.migration_name).join(', ')}.`);
  out.push(`  - migrate deploy otra vez: exit ${b.redeployWithoutResolve.exitCode}, ${b.redeployWithoutResolve.errors.join(' / ')}. Reversión a mano: ${b.manualRevert}. migrate resolve --rolled-back: exit ${b.resolveRolledBack.exitCode}.`);
  out.push(`  - Intento 2 (${b.attempt2.migration}): exit ${b.attempt2.exitCode}. Columnas: ${b.attempt2.columnsAfter.join(', ')}. Filas de contacto de CVs enviados reescritas: ${b.attempt2.submittedContactRowsRewritten} de ${b.before.submittedCvs}. Trigger después: ${b.attempt2.triggerEnabledAfter === 'O' ? 'habilitado' : b.attempt2.triggerEnabledAfter}.`);
  out.push(`  - Contacto del CV enviado (es) antes: ${JSON.stringify(b.before.contact.location)}; después: city ${JSON.stringify(b.attempt2.contactAfter.city)}, country ${JSON.stringify(b.attempt2.contactAfter.country)}, sin columna location.`);
  out.push(`  - readSubmitted con el cliente v1 tras migrar: ${b.readSubmittedWithV1Client}`);
  console.log(out.join('\n'));
}

await main();
