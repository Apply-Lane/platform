import type { LogLevel } from '@nestjs/common';

/** Del más detallado al más grave: el orden importa. */
export const LOG_LEVELS = ['verbose', 'debug', 'log', 'warn', 'error', 'fatal'] as const satisfies LogLevel[];

/** En lugar de la URL del servicio `pdf`: usa el PDF falso de los tests. */
export const FAKE_PDF = 'fake';

/** También es el token de Nest. */
export abstract class AppConfig {
  declare readonly databaseUrl: string;
  declare readonly port: number;
  declare readonly logLevel: LogLevel;
  declare readonly secretsDir: string;
  declare readonly anthropicUrl: string;
  /** Donde se inicia sesión con ChatGPT: por acá pasan los tokens de la cuenta del usuario. */
  declare readonly openAiAuthUrl: string;
  declare readonly openAiApiUrl: string;
  /** La URL del servicio `pdf`, o `FAKE_PDF`. */
  declare readonly pdfUrl: string;
  declare readonly isProduction: boolean;
}

export const DEFAULT_ANTHROPIC_URL = 'https://api.anthropic.com';
export const DEFAULT_OPENAI_AUTH_URL = 'https://auth.openai.com';
export const DEFAULT_OPENAI_API_URL = 'https://api.openai.com';

type Env = Record<string, string | undefined>;

type Variable<T> = {
  description: string;
  /** Sin valor por defecto, la variable es obligatoria. */
  fallback?: T;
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
  secretsDir: [
    'SECRETS_DIR',
    {
      description: 'la carpeta donde el back guarda su clave maestra',
      fallback: '.secrets',
      parse: (raw) => raw,
    },
  ],
  // Existe para los tests: con otra dirección, la API key del usuario va a otro lado.
  anthropicUrl: [
    'ANTHROPIC_API_URL',
    {
      description: 'la URL de la API de Claude, con https (http solo en esta máquina)',
      fallback: DEFAULT_ANTHROPIC_URL,
      parse: (raw) => (isPrivateChannel(raw) ? raw : undefined),
    },
  ],
  // Como la de Claude: solo para los tests.
  openAiAuthUrl: [
    'OPENAI_AUTH_URL',
    {
      description: 'la URL del inicio de sesión de OpenAI, con https (http solo en esta máquina)',
      fallback: DEFAULT_OPENAI_AUTH_URL,
      parse: (raw) => (isPrivateChannel(raw) ? raw : undefined),
    },
  ],
  openAiApiUrl: [
    'OPENAI_API_URL',
    {
      description: 'la URL de la API de OpenAI, con https (http solo en esta máquina)',
      fallback: DEFAULT_OPENAI_API_URL,
      parse: (raw) => (isPrivateChannel(raw) ? raw : undefined),
    },
  ],
  pdfUrl: [
    'PDF_URL',
    {
      description: `la URL del servicio pdf, http://pdf:3002 en Compose y http://localhost:3002 fuera, o «${FAKE_PDF}» para no usarlo`,
      parse: (raw) => (raw === FAKE_PDF || /^https?:$/.test(urlProtocol(raw) ?? '') ? raw : undefined),
    },
  ],
  // La define la imagen de producción (Dockerfile), no compose.yaml.
  isProduction: [
    'NODE_ENV',
    { description: 'production en producción', fallback: false, parse: (raw) => raw === 'production' },
  ],
};

const LOOPBACK = /^(localhost|127(\.\d{1,3}){3}|\[::1\])$/;

function isPrivateChannel(raw: string): boolean {
  if (!URL.canParse(raw)) return false;
  const { protocol, hostname } = new URL(raw);
  return protocol === 'https:' || (protocol === 'http:' && LOOPBACK.test(hostname));
}

function urlProtocol(raw: string): string | undefined {
  try {
    return new URL(raw).protocol;
  } catch {
    return undefined;
  }
}

export class ConfigError extends Error {
  readonly variables: string[];

  constructor(problems: { variable: string; detail: string }[]) {
    super(`Configuración inválida del back: ${problems.map((p) => `${p.variable} ${p.detail}`).join(' ')}`);
    this.name = 'ConfigError';
    this.variables = problems.map((p) => p.variable);
  }
}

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
