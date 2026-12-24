# syntax=docker/dockerfile:1
# Contexto de build: pdf/ (ver compose.yaml).

# Versión menor fija para que dos builds den la misma imagen; Dependabot la sube.
FROM node:24.24-bookworm-slim AS base
ENV PUPPETEER_CACHE_DIR=/opt/chrome
WORKDIR /app
# tini: junta los procesos que Chrome deja huérfanos cuando se cae. unzip: lo usa el instalador de Chrome.
RUN apt-get update && apt-get install -y --no-install-recommends tini unzip \
  && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev
# Chrome, para la arquitectura de la imagen y en la versión que fija Puppeteer, y las librerías que pide.
COPY --chown=node:node src/chrome.ts ./src/
COPY scripts ./scripts
RUN apt-get update && npm run browser -- --install-deps \
  && rm -rf /var/lib/apt/lists/*
# Lo que la tipografía del CV no trae: símbolos, emojis y los demás alfabetos. Sin ellas salen cajas vacías (unos 65 MB).
RUN apt-get update && apt-get install -y --no-install-recommends \
    fonts-dejavu-core fonts-noto-color-emoji fonts-noto-core fonts-wqy-microhei \
  && rm -rf /var/lib/apt/lists/*
COPY --chown=node:node src ./src
USER node
EXPOSE 3002
# La imagen slim no trae curl; Node trae fetch.
HEALTHCHECK --interval=30s --timeout=6s --start-period=30s --start-interval=1s --retries=3 \
  CMD ["node", "-e", "fetch('http://localhost:3002/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
ENTRYPOINT ["tini", "--"]

# Las dos corren el mismo TypeScript, sin compilar: Node 24 le saca los tipos.
FROM base AS dev
CMD ["npm", "run", "dev"]

FROM base AS prod
ENV NODE_ENV=production
CMD ["node", "src/main.ts"]
