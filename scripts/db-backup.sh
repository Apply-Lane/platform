#!/bin/sh
# Uso: npm run db:backup. Necesita el contenedor db levantado.
set -eu

cd "$(dirname "$0")/.."

if [ -z "$(docker compose ps --status running -q db)" ]; then
  echo "La base no está corriendo. Levantala con: docker compose up -d --wait db" >&2
  exit 1
fi

mkdir -p backups
file="backups/${COMPOSE_PROJECT_NAME:-apply-lane}-$(date +%Y-%m-%d-%H%M%S).dump"

# Se escribe a un .partial y se renombra al final para no dejar un respaldo a medias.
if docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom' > "$file.partial"; then
  mv "$file.partial" "$file"
  echo "Respaldo guardado en $file"
else
  rm -f "$file.partial"
  echo "No se pudo respaldar la base." >&2
  exit 1
fi
