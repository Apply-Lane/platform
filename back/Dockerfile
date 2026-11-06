# syntax=docker/dockerfile:1
# Contexto de build: back/ (ver compose.yaml).

FROM node:24-slim AS base
# openssl: lo necesita el motor de migraciones de Prisma.
RUN apt-get update && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*
ENV CHECKPOINT_DISABLE=1
WORKDIR /app

# Dependencias, cacheadas aparte del código.
FROM base AS deps
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

# Desarrollo: Compose sincroniza src/ y Nest recompila (hot reload).
FROM deps AS dev
# procps (`ps`): `nest start --watch` lo usa para cortar el proceso anterior
# al reiniciar; sin él, el viejo queda vivo y el nuevo choca con el puerto.
RUN apt-get update && apt-get install -y --no-install-recommends procps \
  && rm -rf /var/lib/apt/lists/*
COPY . .
EXPOSE 3001
CMD ["npm", "run", "dev"]

FROM dev AS build
RUN npm run build && npm prune --omit=dev

# Producción: solo dist, migraciones y dependencias de producción. La CLI de
# Prisma es dependencia de producción porque corre `migrate deploy` al arrancar.
FROM base AS prod
ENV NODE_ENV=production \
    PATH=/app/node_modules/.bin:$PATH
COPY --from=build --chown=node:node /app/package.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/prisma ./prisma
COPY --from=build --chown=node:node /app/prisma.config.ts ./
USER node
EXPOSE 3001
CMD ["sh", "-c", "prisma migrate deploy && exec node dist/main.js"]
