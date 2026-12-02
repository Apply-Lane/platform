#!/bin/sh
# Respalda la base local en backups/<proyecto>-<fecha>.dump (formato custom de pg_dump).
# Uso: npm run db:backup (o sh scripts/db-backup.sh). Necesita el contenedor db levantado.
# Usa el proyecto de Compose de siempre (apply-lane) o el de COMPOSE_PROJECT_NAME.
set -eu

cd "$(dirname "$0")/.."

if [ -z "$(docker compose ps --status running -q db)" ]; then
  echo "La base no está corriendo. Levantala con: docker compose up -d --wait db" >&2
  exit 1
fi

mkdir -p backups
file="backups/${COMPOSE_PROJECT_NAME:-apply-lane}-$(date +%Y-%m-%d-%H%M%S).dump"

# Usuario y base salen del propio contenedor: los mismos que fijó compose.yaml.
# Se escribe a un .partial y se renombra al final para no dejar un respaldo a medias.
if docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom' > "$file.partial"; then
  mv "$file.partial" "$file"
  echo "Respaldo guardado en $file"
else
  rm -f "$file.partial"
  echo "No se pudo respaldar la base." >&2
  exit 1
fi
