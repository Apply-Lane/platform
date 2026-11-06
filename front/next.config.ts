import type { NextConfig } from 'next';

const config: NextConfig = {
  // Imagen de producción mínima: server.js + dependencias usadas.
  output: 'standalone',
  poweredByHeader: false,
};

export default config;
