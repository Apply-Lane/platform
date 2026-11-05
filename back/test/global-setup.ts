import { execSync } from 'node:child_process';
import type { TestProject } from 'vitest/node';

/**
 * Los tests corren contra un PostgreSQL real, en una base propia
 * (`applylane_test` por defecto, o `TEST_DATABASE_URL`). Acá solo se aplican
 * las migraciones pendientes; cada test deja sus tablas como las necesita.
 */
export default function setup(project: TestProject) {
  const env = { ...process.env, ...project.config.env };
  execSync('prisma migrate deploy', { stdio: 'inherit', env });
}
