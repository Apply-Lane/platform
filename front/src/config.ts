import 'server-only';

export interface ServerConfig {
  apiUrl: string;
}

const EXAMPLE = 'tiene que ser la URL http(s) del back, por ejemplo http://backend:3001';

export function parseServerConfig(env: Record<string, string | undefined>): ServerConfig {
  const raw = env.API_URL?.trim();
  if (!raw) throw new Error(`Configuración inválida del front: API_URL falta: ${EXAMPLE}.`);
  let url: URL | undefined;
  try {
    url = new URL(raw);
  } catch {
    url = undefined;
  }
  if (!url || (url.protocol !== 'http:' && url.protocol !== 'https:')) {
    throw new Error(`Configuración inválida del front: API_URL no es válida («${raw}»): ${EXAMPLE}.`);
  }
  return { apiUrl: raw.replace(/\/+$/, '') };
}

let cached: ServerConfig | undefined;

export function serverConfig(): ServerConfig {
  cached ??= parseServerConfig(process.env);
  return cached;
}
