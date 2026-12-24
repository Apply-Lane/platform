#!/bin/sh
# Con el contenedor `pdf` detenido, exportar dice que no está disponible y el resto de la app sigue.
# Lo corre stack.sh con el stack levantado, antes de los recorridos.
set -eu
cd "$(dirname "$0")/../.."
# Sin él, Compose usa el proyecto de desarrollo: le apagaría `pdf` y le dejaría un CV en la base.
: "${COMPOSE_PROJECT_NAME:?Definí COMPOSE_PROJECT_NAME con el proyecto a probar, o corré npm run stack.}"
api="http://127.0.0.1:${API_PORT:-3001}/api"

post() {
  curl -sS --max-time 30 --json "$2" "$api/$1"
}

cv=$(post base-cvs '{"name":"Con el servicio pdf detenido","language":"es"}' | sed -E 's/.*"id":"([0-9a-f-]{36})".*/\1/')
docker compose stop pdf
answer=$(post "base-cvs/$cv/exports" '{"revision":1}')
health=$(curl -sS --max-time 10 -o /dev/null -w '%{http_code}' "$api/health/ready")
docker compose up --detach --wait --no-build pdf
exported=$(post "base-cvs/$cv/exports" '{"revision":1}')

echo "Detenido: $answer"
echo "Salud del back: $health"
echo "De nuevo arriba: $exported"
echo "$answer" | grep -q '"code":"pdf_unavailable"'
[ "$health" = 200 ]
echo "$exported" | grep -q '"revision":1'
