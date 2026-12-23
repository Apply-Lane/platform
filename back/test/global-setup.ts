import { execSync } from 'node:child_process';
import type { TestProject } from 'vitest/node';

/** PostgreSQL real, en una base propia: `applylane_test` o `TEST_DATABASE_URL`. */
export default function setup(project: TestProject) {
  const env = { ...process.env, ...project.config.env };
  execSync('prisma migrate deploy', { stdio: 'inherit', env });
}
