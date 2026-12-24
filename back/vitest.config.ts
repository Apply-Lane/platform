import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { defineConfig } from 'vitest/config';

const DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgresql://applylane:applylane@localhost:5432/applylane_test';
const SECRETS_DIR = mkdtempSync(path.join(tmpdir(), 'apply-lane-tests-'));

export default defineConfig({
  test: {
    globals: true,
    include: ['test/**/*.e2e-spec.ts', 'test/**/*.spec.ts', 'src/**/*.spec.ts'],
    globalSetup: ['test/global-setup.ts'],
    env: { DATABASE_URL, LOG_LEVEL: 'warn', SECRETS_DIR, PDF_URL: 'fake' },
    // Los tests comparten la base: corren de a un archivo.
    fileParallelism: false,
  },
});
