#!/bin/sh
# Levanta el stack de producción, prueba que responde, corre los recorridos y lo baja con sus volúmenes, pase o falle.
# Uso, desde e2e/: `npm run stack`, o `npm run stack -- <argumentos de playwright test>`.
# E2E_NO_BUILD=1 usa las imágenes ya construidas (la CI las construye antes, con caché).
set -u
cd "$(dirname "$0")/../.."

export COMPOSE_FILE="${COMPOSE_FILE:-compose.yaml:compose.prod.yaml}"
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
# --wait falla si un servicio sale o no queda sano (por ejemplo, una migración rota).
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

echo '--- Recorridos de navegador'
E2E_BASE_URL="$web" npm --prefix e2e test -- "$@"
status=$?
[ "$status" -ne 0 ] && logs
exit "$status"
