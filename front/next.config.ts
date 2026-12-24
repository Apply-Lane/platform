import type { NextConfig } from 'next';
import { ACTION_BODY_LIMIT } from './src/files/upload';

const config: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  // Sin el indicador de Next en desarrollo: tapa la sidebar y se mete en el orden de Tab.
  devIndicators: false,
  // En desarrollo, Next imprime los argumentos de cada acción, entre ellos la API key, y la URL de cada pedido: la de
  // la vuelta de ChatGPT trae el código del inicio de sesión.
  logging: { serverFunctions: false, incomingRequests: { ignore: [/^\/auth\/chatgpt\/callback/] } },
  // El navegador lo pide solo donde no hay un HTML que apunte a `app/icon.svg`.
  rewrites: async () => [{ source: '/favicon.ico', destination: '/icon.svg' }],
  // Ningún otro sitio puede mostrar la app adentro de la suya. `self`: el editor muestra la vista previa en un iframe.
  headers: async () => [
    { source: '/:path*', headers: [{ key: 'Content-Security-Policy', value: "frame-ancestors 'self'" }] },
  ],
  experimental: {
    serverActions: { bodySizeLimit: ACTION_BODY_LIMIT },
  },
};

export default config;
