// El módulo de configuración es el único que lee el entorno: sin violaciones.
export const databaseUrl = process.env.DATABASE_URL;
const { env } = process;
export const port = env.PORT;
