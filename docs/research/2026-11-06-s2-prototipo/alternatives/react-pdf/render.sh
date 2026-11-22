#!/usr/bin/env bash
# Renderiza cada fixture (salvo los de XSS) con @react-pdf/renderer dentro de s2-tools-node, en A4 y Letter.
#   alternatives/react-pdf/render.sh <out> <dir de fixtures>...   → <out>/pdf/<cv>.reactpdf.<A4|Letter>.pdf
# La imagen copia alternatives/ al construirse; si render.mjs cambió:
#   docker build -f tools/node/Dockerfile -t s2-tools-node .  (desde la carpeta del prototipo)
set -euo pipefail
OUT="$(mkdir -p "$1/pdf" && cd "$1" && pwd)"; shift
mounts=(); args=(); i=0
for d in "$@"; do mounts+=(-v "$(cd "$d" && pwd):/in/$i:ro"); args+=("/in/$i"); i=$((i + 1)); done
docker run --rm -v "$OUT:/out" "${mounts[@]}" s2-tools-node node /work/alternatives/react-pdf/render.mjs /out "${args[@]}"
