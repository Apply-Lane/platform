import type { NextConfig } from 'next';

const config: NextConfig = {
  // Imagen de producción mínima: server.js + dependencias usadas.
  output: 'standalone',
  // El monorepo: Next traza dependencias desde la raíz.
  outputFileTracingRoot: new URL('../..', import.meta.url).pathname,
  poweredByHeader: false,
};

export default config;
