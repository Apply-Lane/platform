#!/usr/bin/env bash
# run-llm.sh <carpeta> <contenedor backend> [opciones de prepare.mjs]
# Gasta tokens de la cuenta configurada en ese back. Sin SEND=yes solo dice cuántos pedidos haría.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
out=$1 container=$2
shift 2
node "$here/prepare.mjs" "$out" "$@" >"$out/requests.jsonl"
if [ "${SEND:-no}" != yes ]; then
  echo "No se mandó nada. Para mandarlos: SEND=yes $0 $out $container $*"
  exit 0
fi
docker exec -i "$container" node --input-type=module -e "$(cat "$here/send.mjs")" <"$out/requests.jsonl" >"$out/replies.jsonl"
node "$here/compare.mjs" "$out" "$out/replies.jsonl"
