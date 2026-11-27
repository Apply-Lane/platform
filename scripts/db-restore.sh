#!/bin/sh
# Restaura la base local desde un respaldo de scripts/db-backup.sh y reemplaza los datos actuales.
# Uso: npm run db:restore -- backups/<archivo>.dump [--yes]
# Sin --yes pide confirmación; sin una terminal, --yes es obligatorio.
# Usa el proyecto de Compose de siempre (apply-lane) o el de COMPOSE_PROJECT_NAME.
set -eu

usage="Uso: npm run db:restore -- backups/<archivo>.dump [--yes]"
file=""
yes=""
for arg in "$@"; do
  case "$arg" in
    -y | --yes) yes=1 ;;
    -*) echo "Opción desconocida: $arg. $usage" >&2; exit 2 ;;
    *) file="$arg" ;;
  esac
done
[ -n "$file" ] || { echo "$usage" >&2; exit 2; }

# La ruta es relativa a donde se corrió el comando (npm la deja en INIT_CWD).
name="$file"
case "$file" in
  /*) ;;
  *) file="${INIT_CWD:-$PWD}/$file" ;;
esac
[ -f "$file" ] || { echo "No existe el archivo $name" >&2; exit 1; }

cd "$(dirname "$0")/.."

if [ -z "$(docker compose ps --status running -q db)" ]; then
  echo "La base no está corriendo. Levantala con: docker compose up -d --wait db" >&2
  exit 1
fi

if ! docker compose exec -T db pg_restore --list < "$file" > /dev/null 2>&1; then
  echo "$name no es un respaldo de npm run db:backup." >&2
  exit 1
fi

echo "Vas a reemplazar TODOS los datos de la base local por los de $name."
echo "Lo que cargaste después de ese respaldo se pierde."
if [ -z "$yes" ]; then
  if [ ! -t 0 ]; then
    echo "Sin una terminal para confirmar no se cambia nada. Para seguir igual, sumá --yes." >&2
    exit 1
  fi
  printf 'Escribí «si» para continuar: '
  read -r answer || answer=""
  case "$answer" in
    si | sí | SI | Si | SÍ | Sí | yes | YES | Yes) ;;
    *) echo "Cancelado. No se cambió nada."; exit 1 ;;
  esac
fi

# El back no puede tener conexiones abiertas mientras se reemplaza la base.
backend_was_running=""
if [ -n "$(docker compose ps --status running -q backend)" ]; then
  backend_was_running=1
  docker compose stop backend
fi

# Se restaura primero en una base aparte y recién si sale bien reemplaza a la
# actual: si el restore falla, la base actual queda como estaba.
if ! docker compose exec -T db sh -c '
  set -e
  export PGOPTIONS="-c client_min_messages=warning"
  tmp="${POSTGRES_DB}_restore"
  dropdb -U "$POSTGRES_USER" --if-exists "$tmp"
  createdb -U "$POSTGRES_USER" "$tmp"
  if ! pg_restore -U "$POSTGRES_USER" -d "$tmp" --no-owner --exit-on-error; then
    dropdb -U "$POSTGRES_USER" --if-exists "$tmp"
    exit 1
  fi
  psql -U "$POSTGRES_USER" -d postgres -v ON_ERROR_STOP=1 -q \
    -c "DROP DATABASE \"$POSTGRES_DB\" WITH (FORCE)" \
    -c "ALTER DATABASE \"$tmp\" RENAME TO \"$POSTGRES_DB\""
' < "$file"; then
  echo "No se pudo restaurar. La base quedó como estaba." >&2
  [ -z "$backend_was_running" ] || docker compose start backend
  exit 1
fi
echo "Base restaurada desde $name"

# Al arrancar, el back aplica las migraciones que le falten al respaldo.
if [ -n "$backend_was_running" ]; then
  docker compose start backend
  echo "Back reiniciado: aplica las migraciones pendientes al arrancar (ver docker compose logs backend)."
fi
