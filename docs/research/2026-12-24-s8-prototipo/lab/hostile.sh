#!/usr/bin/env bash
# hostile.sh <pdf|docx> [segundos] [librería…]: los archivos maliciosos se crean y se abren solo adentro del contenedor.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
exec docker run --rm --network none --memory 512m --memory-swap 512m --pids-limit 128 --cap-drop ALL \
  --security-opt no-new-privileges --stop-timeout 5 -v "$here":/lab/src:ro al-s8-lab \
  timeout 2400 python src/hostile.py "$1" "${2:-20}" "${@:3}"
