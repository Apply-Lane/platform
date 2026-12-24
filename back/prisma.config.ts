import { defineConfig } from 'prisma/config';

/** `DATABASE_URL` se pide recién al migrar: `prisma generate` corre sin base, en el build de la imagen. */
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
