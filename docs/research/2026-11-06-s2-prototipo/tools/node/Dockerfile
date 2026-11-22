# Herramientas en Node del spike S2: render del HTML, pdf.js y la alternativa @react-pdf/renderer.
# Se construye con el contexto en la carpeta del prototipo: docker build -f tools/node/Dockerfile -t s2-tools-node .
FROM node:24-bookworm-slim
WORKDIR /work/tools/node
COPY tools/node/package.json ./
RUN npm install --omit=dev --no-audit --no-fund
COPY template /work/template
COPY tools/node /work/tools/node
COPY alternatives /work/alternatives
