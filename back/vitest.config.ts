import { defineConfig } from 'vitest/config';

const DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgresql://applylane:applylane@localhost:5432/applylane_test';

export default defineConfig({
  test: {
    globals: true,
    include: ['test/**/*.e2e-spec.ts', 'test/**/*.spec.ts', 'src/**/*.spec.ts'],
    globalSetup: ['test/global-setup.ts'],
    env: { DATABASE_URL, LOG_LEVEL: 'warn', PDF_URL: 'fake' },
    // Los tests comparten la base: corren de a un archivo.
    fileParallelism: false,
  },
});
