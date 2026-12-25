# Laboratorio de S8: Node y Python en una sola imagen, para medir todo con el mismo arnés.
FROM node:24.24-bookworm-slim AS node
WORKDIR /lab
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund --ignore-scripts

FROM python:3.14-slim-bookworm
COPY --from=node /usr/local/bin/node /usr/local/bin/node
WORKDIR /lab
COPY requirements.txt ./
RUN pip install --no-cache-dir --no-compile -r requirements.txt
COPY --from=node /lab/node_modules ./node_modules
COPY package.json ./
RUN useradd --create-home lab
USER lab
