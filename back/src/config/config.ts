import type { LogLevel } from '@nestjs/common';

/** Niveles de log, del más detallado al más grave (los nombres son los de Nest). */
export const LOG_LEVELS = ['verbose', 'debug', 'log', 'warn', 'error', 'fatal'] as const satisfies LogLevel[];

/**
 * La configuración del back, ya validada. Es también el token de Nest: un
 * servicio que la necesita la recibe en el constructor (`config: AppConfig`).
 */
export abstract class AppConfig {
  /** `DATABASE_URL`: conexión a PostgreSQL. */
  declare readonly databaseUrl: string;
  /** `PORT`: puerto donde escucha la API. */
  declare readonly port: number;
  /** `LOG_LEVEL`: el nivel mínimo que se escribe en el log. */
  declare readonly logLevel: LogLevel;
}

type Env = Record<string, string | undefined>;

/** Cada variable: cómo se valida y qué se le dice a quien la configuró mal. */
type Variable<T> = {
  /** Qué es, para el mensaje de error. */
  description: string;
  /** Sin valor por defecto, la variable es obligatoria. */
  fallback?: T;
  /** Devuelve el valor tipado, o `undefined` si el texto no sirve. */
  parse: (raw: string) => T | undefined;
};

const SCHEMA: { [K in keyof AppConfig]: [name: string, variable: Variable<AppConfig[K]>] } = {
  databaseUrl: [
    'DATABASE_URL',
    {
      description: 'la URL de PostgreSQL, por ejemplo postgresql://applylane:applylane@db:5432/applylane',
      parse: (raw) => (/^postgres(ql)?:$/.test(urlProtocol(raw) ?? '') ? raw : undefined),
    },
  ],
  port: [
    'PORT',
    {
      description: 'un número de puerto entre 1 y 65535',
      fallback: 3001,
      parse: (raw) => {
        const port = /^\d+$/.test(raw) ? Number(raw) : NaN;
        return port >= 1 && port <= 65535 ? port : undefined;
      },
    },
  ],
  logLevel: [
    'LOG_LEVEL',
    {
      description: `uno de ${LOG_LEVELS.join(', ')}`,
      fallback: 'log',
      parse: (raw) => LOG_LEVELS.find((level) => level === raw),
    },
  ],
};

function urlProtocol(raw: string): string | undefined {
  try {
    return new URL(raw).protocol;
  } catch {
    return undefined;
  }
}

/** La configuración no sirve. El mensaje nombra cada variable que falta o es inválida. */
export class ConfigError extends Error {
  /** Los nombres de las variables con problemas. */
  readonly variables: string[];

  constructor(problems: { variable: string; detail: string }[]) {
    super(`Configuración inválida del back: ${problems.map((p) => `${p.variable} ${p.detail}`).join(' ')}`);
    this.name = 'ConfigError';
    this.variables = problems.map((p) => p.variable);
  }
}

/**
 * Lee y valida la configuración del entorno. Es el único lugar del back que lee
 * `process.env` (lo verifica `apply-lane/config-access`). Si falta una variable
 * obligatoria o alguna es inválida, tira `ConfigError` con todas juntas.
 */
export function loadConfig(env: Env = process.env): AppConfig {
  const config: Record<string, unknown> = {};
  const problems: { variable: string; detail: string }[] = [];
  for (const [key, [name, variable]] of Object.entries(SCHEMA) as [string, [string, Variable<unknown>]][]) {
    const raw = env[name]?.trim();
    if (!raw) {
      if (variable.fallback === undefined)
        problems.push({ variable: name, detail: `falta: tiene que ser ${variable.description}.` });
      config[key] = variable.fallback;
      continue;
    }
    const value = variable.parse(raw);
    if (value === undefined)
      problems.push({ variable: name, detail: `no es válida: tiene que ser ${variable.description}.` });
    config[key] = value;
  }
  if (problems.length > 0) throw new ConfigError(problems);
  return Object.freeze(config) as unknown as AppConfig;
}
