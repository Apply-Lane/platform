# syntax=docker/dockerfile:1
# Contexto de build: la raíz del monorepo (ver compose.yaml).

FROM node:24-slim AS base
# openssl: lo necesita el motor de migraciones de Prisma.
RUN apt-get update && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    COREPACK_ENABLE_DOWNLOAD_PROMPT=0 \
    CHECKPOINT_DISABLE=1
RUN corepack enable
WORKDIR /repo

# Dependencias de la API y del paquete compartido, cacheadas aparte del código.
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/contracts/package.json packages/contracts/
COPY apps/api/package.json apps/api/
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile --filter @apply-lane/api...

# Desarrollo: Compose sincroniza apps/api/src y Nest recompila (hot reload).
FROM deps AS dev
COPY tsconfig.base.json ./
COPY packages/contracts packages/contracts
COPY apps/api apps/api
RUN pnpm --filter @apply-lane/contracts build
WORKDIR /repo/apps/api
EXPOSE 3001
CMD ["pnpm", "dev"]

FROM dev AS build
RUN pnpm build
# Copia la API con solo sus dependencias de producción (contracts incluido).
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm --filter @apply-lane/api deploy --prod --legacy /out

# Producción: sin dependencias de desarrollo ni código fuente (solo dist,
# migraciones y la CLI de Prisma, que corre `migrate deploy` al arrancar).
FROM node:24-slim AS prod
RUN apt-get update && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production \
    CHECKPOINT_DISABLE=1 \
    PATH=/app/node_modules/.bin:$PATH
WORKDIR /app
COPY --from=build --chown=node:node /out ./
COPY --from=build --chown=node:node /repo/apps/api/dist ./dist
USER node
EXPOSE 3001
CMD ["sh", "-c", "prisma migrate deploy && exec node dist/main.js"]
