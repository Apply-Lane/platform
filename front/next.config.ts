import type { NextConfig } from 'next';
import { ACTION_BODY_LIMIT } from './src/files/upload';

const config: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  // Sin el indicador de Next en desarrollo: tapa la sidebar y se mete en el orden de Tab.
  devIndicators: false,
  experimental: {
    serverActions: { bodySizeLimit: ACTION_BODY_LIMIT },
  },
};

export default config;
