/** Compose publica el front solo en esta máquina. Otro nombre es una página ajena que apunta su dominio acá. */
const KNOWN_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;

export function isKnownHost(headers: Headers): boolean {
  return KNOWN_HOST.test(headers.get('host') ?? '');
}
