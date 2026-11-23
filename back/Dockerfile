# syntax=docker/dockerfile:1
# Contexto de build: back/ (ver compose.yaml).

# Versión menor fija para que dos builds den la misma imagen; Dependabot la sube.
FROM node:24.22-bookworm-slim AS base
# openssl: lo necesita el motor de migraciones de Prisma.
RUN apt-get update && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*
ENV CHECKPOINT_DISABLE=1
WORKDIR /app

# Todas las dependencias, para desarrollo y para compilar. Solo se reinstalan
# si cambia package-lock.json.
FROM base AS deps
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

# Solo las de producción, en paralelo con el build. La CLI de Prisma es
# dependencia de producción porque corre `migrate deploy` al arrancar.
FROM base AS prod-deps
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev

# Desarrollo: Compose sincroniza src/ y Nest recompila (hot reload).
FROM deps AS dev
# procps (`ps`): `nest start --watch` lo usa para cortar el proceso anterior
# al reiniciar; sin él, el viejo queda vivo y el nuevo choca con el puerto.
RUN apt-get update && apt-get install -y --no-install-recommends procps \
  && rm -rf /var/lib/apt/lists/*
COPY . .
EXPOSE 3001
CMD ["npm", "run", "dev"]

# Compilación: primero el cliente de Prisma, que solo depende del esquema, y
# después el código, para que tocar src/ no vuelva a generar el cliente.
FROM deps AS build
COPY prisma.config.ts ./
COPY prisma/schema.prisma ./prisma/
RUN npm run db:generate
COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY src ./src
RUN npm run compile

# Producción: dependencias de producción, dist y migraciones.
FROM base AS prod
ENV NODE_ENV=production \
    PATH=/app/node_modules/.bin:$PATH
COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node package.json prisma.config.ts ./
COPY --chown=node:node prisma ./prisma
COPY --from=build --chown=node:node /app/dist ./dist
USER node
EXPOSE 3001
CMD ["sh", "-c", "prisma migrate deploy && exec node dist/main.js"]
