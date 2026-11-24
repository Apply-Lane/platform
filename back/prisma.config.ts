import { defineConfig } from 'prisma/config';

/**
 * Configuración de la CLI de Prisma. Corre en otro proceso que el back, así
 * que no usa `src/config`: lee `DATABASE_URL` del entorno. La URL se pide recién
 * cuando un comando la necesita (`migrate`), porque `prisma generate` corre sin
 * base, en el build de la imagen. Sin ella, migrar falla nombrando la variable,
 * igual que el back.
 */
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: {
    get url() {
      const url = process.env.DATABASE_URL?.trim();
      if (!url)
        throw new Error('Configuración inválida del back: DATABASE_URL falta: tiene que ser la URL de PostgreSQL.');
      return url;
    },
  },
});
