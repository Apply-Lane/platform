import type { NextConfig } from 'next';

const config: NextConfig = {
  // Imagen de producción mínima: server.js + dependencias usadas.
  output: 'standalone',
  poweredByHeader: false,
  // Sin el indicador de Next en desarrollo: tapa la sidebar y se mete en el orden de Tab.
  devIndicators: false,
};

export default config;
