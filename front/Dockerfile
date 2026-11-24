# syntax=docker/dockerfile:1
# Contexto de build: front/ (ver compose.yaml).

# Versión menor fija para que dos builds den la misma imagen; Dependabot la sube.
FROM node:24.22-bookworm-slim AS base
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app

# Dependencias, cacheadas aparte del código. Solo se reinstalan si cambia
# package-lock.json.
FROM base AS deps
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

# Desarrollo: Compose sincroniza app/ y src/ y Next recarga (hot reload).
FROM deps AS dev
COPY . .
EXPOSE 3000
CMD ["npm", "run", "dev"]

# Compilación: solo lo que usa `next build`. .next/cache queda entre builds
# como caché de BuildKit, así Next reusa lo que no cambió.
FROM deps AS build
COPY next.config.ts instrumentation.ts tsconfig.json postcss.config.mjs ./
COPY app ./app
COPY src ./src
RUN --mount=type=cache,target=/app/.next/cache npm run build

# Producción: el servidor standalone de Next, con solo lo que usa.
FROM base AS prod
ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=3000
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
USER node
EXPOSE 3000
# Sano = el servidor de Next responde la página de inicio, que no depende del
# back. Node trae fetch; la imagen slim no trae curl.
HEALTHCHECK --interval=30s --timeout=3s --start-period=30s --start-interval=2s --retries=3 \
  CMD ["node", "-e", "fetch('http://localhost:'+(process.env.PORT||3000)+'/').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "server.js"]
