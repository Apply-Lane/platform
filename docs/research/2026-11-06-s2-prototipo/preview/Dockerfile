# Laboratorio de la vista previa: Chromium, Firefox y WebKit de Playwright.
# Contexto: la carpeta del prototipo. docker build -f preview/Dockerfile -t s2-preview .
FROM mcr.microsoft.com/playwright:v1.65.1-noble
WORKDIR /work/preview
COPY preview/package.json ./
RUN npm install --omit=dev --no-audit --no-fund
COPY template /work/template
COPY preview /work/preview
