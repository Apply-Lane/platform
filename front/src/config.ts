import 'server-only';

/**
 * Configuración del servidor del front. Se valida una vez, al arrancar Next
 * (`instrumentation.ts`): si falta `API_URL` o es inválida, el front no
 * arranca y el error dice cuál. Solo la usa el servidor: el navegador nunca
 * llama al back: `server-only` corta el build si un componente de cliente la
 * importa, aunque sea a través de otro módulo.
 */
export interface ServerConfig {
  /** `API_URL`: dónde escucha el back, visto desde el servidor del front. */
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

/** La configuración del servidor, leída del entorno la primera vez. */
export function serverConfig(): ServerConfig {
  cached ??= parseServerConfig(process.env);
  return cached;
}
