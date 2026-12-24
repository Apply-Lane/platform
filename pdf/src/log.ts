type Level = 'log' | 'warn' | 'error';

/** Una línea de JSON por registro, como el back. Solo conteos, duraciones y resultados: nunca el HTML. */
export function log(level: Level, message: string, data: Record<string, unknown> = {}) {
  console.log(JSON.stringify({ level, timestamp: Date.now(), message, context: 'Pdf', ...data }));
}
