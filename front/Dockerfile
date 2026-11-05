# syntax=docker/dockerfile:1
# Contexto de build: la raíz del monorepo (ver compose.yaml).

FROM node:24-slim AS base
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    COREPACK_ENABLE_DOWNLOAD_PROMPT=0 \
    NEXT_TELEMETRY_DISABLED=1
RUN corepack enable
WORKDIR /repo

# Dependencias de la web y del paquete compartido, cacheadas aparte del código.
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/contracts/package.json packages/contracts/
COPY front/package.json front/
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile --filter @apply-lane/front...

# Desarrollo: Compose sincroniza app/ y src/ y Next recarga (hot reload).
FROM deps AS dev
COPY tsconfig.base.json ./
COPY packages/contracts packages/contracts
COPY front front
RUN pnpm --filter @apply-lane/contracts build
WORKDIR /repo/front
EXPOSE 3000
CMD ["pnpm", "dev"]

FROM dev AS build
RUN pnpm build

# Producción: el servidor standalone de Next, con solo lo que usa.
FROM node:24-slim AS prod
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000
WORKDIR /app
COPY --from=build --chown=node:node /repo/front/.next/standalone ./
COPY --from=build --chown=node:node /repo/front/.next/static ./front/.next/static
USER node
EXPOSE 3000
CMD ["node", "front/server.js"]
