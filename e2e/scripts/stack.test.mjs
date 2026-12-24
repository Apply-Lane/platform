import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

/** Corre `stack.sh` con un `docker` que solo anota cómo lo llamaron, y falla. */
function runStack(project) {
  const dir = mkdtempSync(path.join(tmpdir(), 'apply-lane-stack-'));
  try {
    const calls = path.join(dir, 'calls');
    writeFileSync(path.join(dir, 'docker'), `#!/bin/sh\necho "$COMPOSE_PROJECT_NAME: $*" >> '${calls}'\nexit 1\n`);
    chmodSync(path.join(dir, 'docker'), 0o755);
    const { COMPOSE_PROJECT_NAME: _, ...env } = process.env;
    const { status, stderr } = spawnSync('sh', [path.join(import.meta.dirname, 'stack.sh')], {
      env: { ...env, PATH: `${dir}:${env.PATH}`, ...(project && { COMPOSE_PROJECT_NAME: project }) },
      encoding: 'utf8',
    });
    return { status, stderr, calls: existsSync(calls) ? readFileSync(calls, 'utf8') : '' };
  } finally {
    rmSync(dir, { recursive: true });
  }
}

test('con el proyecto de la app no toca Docker, y dice por qué', () => {
  const { status, stderr, calls } = runStack('apply-lane');
  assert.equal(calls, '');
  assert.equal(status, 1);
  assert.match(stderr, /se borraría la base de la app/);
});

test('sin proyecto, o con otro, usa uno que no es el de la app', () => {
  assert.match(runStack().calls, /^apply-lane-e2e: compose up /);
  assert.match(runStack('al-e2e').calls, /^al-e2e: compose up /);
});
