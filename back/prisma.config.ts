import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // `prisma generate` no necesita base (corre en el build de la imagen), así
  // que la URL no es obligatoria acá; migrar sin DATABASE_URL falla igual.
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
