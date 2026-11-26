import type { NextConfig } from 'next';
import { ACTION_BODY_LIMIT } from './src/files/upload';

const config: NextConfig = {
  // Imagen de producción mínima: server.js + dependencias usadas.
  output: 'standalone',
  poweredByHeader: false,
  // Sin el indicador de Next en desarrollo: tapa la sidebar y se mete en el orden de Tab.
  devIndicators: false,
  experimental: {
    // Un archivo se sube con una acción: el tope sale de MAX_UPLOAD_BYTES (hipótesis hasta S8, #14).
    serverActions: { bodySizeLimit: ACTION_BODY_LIMIT },
  },
};

export default config;
