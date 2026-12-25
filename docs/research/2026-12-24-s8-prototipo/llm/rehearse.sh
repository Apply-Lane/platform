#!/usr/bin/env bash
# rehearse.sh <carpeta> <imagen del back>: corre run-llm.sh de punta a punta contra el proveedor de mentira, con un back y
# una base propios, en una red sin salida. Comprueba el camino entero menos el modelo.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
out=$1 image=$2
trap 'docker rm -f al-s8-back al-s8-db >/dev/null 2>&1; docker network rm al-s8-net >/dev/null 2>&1' EXIT
docker network create --internal al-s8-net >/dev/null
docker run -d --rm --name al-s8-db --network al-s8-net --tmpfs /var/lib/postgresql/data \
  -e POSTGRES_USER=spike -e POSTGRES_PASSWORD=spike -e POSTGRES_DB=spike postgres:17-alpine >/dev/null
until docker exec al-s8-db pg_isready -U spike -d spike >/dev/null 2>&1; do sleep 0.5; done
docker run -d --rm --name al-s8-back --network al-s8-net -v "$here/..":/s8:ro -e PDF_URL=fake -e SECRETS_DIR=/secrets \
  -e DATABASE_URL=postgresql://spike:spike@al-s8-db:5432/spike -e ANTHROPIC_API_URL=http://127.0.0.1:9911 "$image" >/dev/null
docker exec -d al-s8-back node /s8/llm/fake_provider.mjs
until docker exec al-s8-back node -e "fetch('http://localhost:3001/api/health/ready').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))" 2>/dev/null; do sleep 1; done
docker exec al-s8-back node -e "
  fetch('http://localhost:3001/api/llm/settings',{method:'PUT',headers:{'content-type':'application/json'},
    body:JSON.stringify({provider:'anthropic',apiKey:'not-a-real-key-000000000',model:'claude-fake'})})
    .then(async r=>{console.log('configuración de mentira:',r.status);process.exit(r.ok?0:1)})"
SEND=yes "$here/run-llm.sh" "$out" al-s8-back --set all
