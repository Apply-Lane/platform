# Contenedor `pdf` del spike S2 (#8): Node + puppeteer-core + chrome-headless-shell, multi-arquitectura.
# docker buildx build --platform linux/amd64,linux/arm64 -t s2-pdf .
FROM node:24-bookworm-slim

# tini como PID 1: reapea los procesos de Chrome que quedan huérfanos (la guía de Puppeteer pide --init).
RUN apt-get update && apt-get install -y --no-install-recommends tini ca-certificates unzip \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund

# La versión de chrome-headless-shell es la que fija puppeteer-core. @puppeteer/browsers elige
# linux64 o linux-arm64 según la arquitectura de la imagen e instala las dependencias de deb.deps.
RUN set -eux; \
    CHS="$(node -e "import('puppeteer-core/internal/revisions.js').then(m => console.log(m.PUPPETEER_REVISIONS['chrome-headless-shell']))")"; \
    apt-get update; \
    npx --yes @puppeteer/browsers@3.2.7 install "chrome-headless-shell@${CHS}" --path /opt/chs --install-deps; \
    find /opt/chs -type f -name chrome-headless-shell -perm -u+x | head -n1 > /app/chrome-path; \
    test -s /app/chrome-path; \
    apt-get purge -y unzip; apt-get autoremove -y; apt-get clean; rm -rf /var/lib/apt/lists/* /root/.npm

COPY server.mjs ./
RUN useradd --system --create-home --uid 10001 pdf
USER pdf
ENV NODE_ENV=production PORT=3002
EXPOSE 3002
HEALTHCHECK --interval=10s --timeout=6s --retries=3 CMD ["node", "-e", "fetch('http://127.0.0.1:3002/healthz').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["node", "server.mjs"]
