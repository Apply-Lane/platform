#!/bin/sh
# Uso, desde e2e/: `npm run stack`, o `npm run stack -- <argumentos de playwright test>`.
# E2E_NO_BUILD=1 usa las imágenes ya construidas.
set -u
cd "$(dirname "$0")/../.."

# La CI define el suyo, con la caché de cada imagen.
export COMPOSE_FILE="${COMPOSE_FILE:-compose.yaml:compose.prod.yaml:e2e/compose.yaml}"
# Otro que el de la app: al terminar se borran los volúmenes, y en los de la app está la base del usuario.
export COMPOSE_PROJECT_NAME="${COMPOSE_PROJECT_NAME:-apply-lane-e2e}"
if [ "$COMPOSE_PROJECT_NAME" = apply-lane ]; then
  echo 'COMPOSE_PROJECT_NAME es «apply-lane», el proyecto de la app: al terminar se borraría la base de la app. Sacá la variable o poné otro nombre.' >&2
  exit 1
fi
web="http://127.0.0.1:${WEB_PORT:-3000}"
api="http://127.0.0.1:${API_PORT:-3001}"
build=--build
[ "${E2E_NO_BUILD:-}" = 1 ] && build=--no-build

logs() {
  echo '--- Estado y logs de los contenedores'
  docker compose ps --all
  docker compose logs --no-color --timestamps
}

trap 'echo "--- Bajando el stack"; docker compose down --volumes' EXIT

echo '--- Levantando el stack'
if ! docker compose up --detach --wait --wait-timeout 180 "$build"; then
  logs
  exit 1
fi

echo '--- Prueba de humo'
if ! curl -fsS --max-time 10 -o /dev/null "$web/" || ! curl -fsS --max-time 10 "$api/api/health/ready"; then
  logs
  exit 1
fi
echo

echo '--- Red del servicio pdf'
if ! sh e2e/scripts/pdf-network.sh; then
  logs
  exit 1
fi

echo '--- Exportar con el servicio pdf detenido'
if ! sh e2e/scripts/pdf-down.sh; then
  logs
  exit 1
fi

echo '--- Los datos de ejemplo se niegan en producción'
# Con una base que no existe: si intentara abrirla, el error sería otro.
seed=$(docker compose exec -T -e DATABASE_URL=postgresql://nobody@127.0.0.1:1/none backend npm run --silent seed 2>&1)
status=$?
echo "$seed"
if [ "$status" -eq 0 ] || ! echo "$seed" | grep -q 'no se cargan en producción'; then
  echo "Tenía que negarse, y terminó con código $status." >&2
  exit 1
fi

echo '--- Recorridos de navegador'
backend_env() { docker compose exec -T backend printenv "$1"; }
E2E_ANTHROPIC_API_URL=$(backend_env ANTHROPIC_API_URL)
E2E_OPENAI_AUTH_URL=$(backend_env OPENAI_AUTH_URL)
E2E_OPENAI_API_URL=$(backend_env OPENAI_API_URL)
export E2E_ANTHROPIC_API_URL E2E_OPENAI_AUTH_URL E2E_OPENAI_API_URL
E2E_BASE_URL="$web" E2E_API_URL="$api" npm --prefix e2e test -- "$@"
status=$?
[ "$status" -ne 0 ] && logs
exit "$status"
