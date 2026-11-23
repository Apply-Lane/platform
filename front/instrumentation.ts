/**
 * Next llama a `register` una vez, al arrancar el servidor y antes de atender
 * pedidos. Acá se valida la configuración: si falta `API_URL` o es inválida, el
 * front termina con el error que la nombra, en lugar de quedar levantado
 * respondiendo 500.
 */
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
