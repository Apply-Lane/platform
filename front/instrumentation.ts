/** Sin validar al arrancar, el front quedaría levantado respondiendo 500. */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { serverConfig } = await import('./src/config');
    try {
      serverConfig();
    } catch (error) {
      console.error(error instanceof Error ? error.message : error);
      process.exit(1);
    }
  }
}
