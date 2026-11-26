import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    tsconfigPaths: true,
    // `server-only` tira error fuera de un componente de servidor. En los tests, los módulos del
    // servidor (`src/api/server.ts`) se prueban directo, como hace Next con la condición `react-server`.
    alias: { 'server-only': fileURLToPath(new URL('./node_modules/server-only/empty.js', import.meta.url)) },
  },
  test: {
    // Zona fija y lejos de UTC: una fecha que se formatee en UTC cae en otro día y el test lo ve.
    env: { TZ: 'America/Argentina/Buenos_Aires' },
    environment: 'jsdom',
    setupFiles: ['src/test-setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'app/**/*.test.{ts,tsx}', 'eslint/**/*.test.ts'],
  },
});
