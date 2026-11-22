#!/usr/bin/env bash
# Corre el experimento completo del spike S2. Todo en Docker.
#
#   ./run.sh <out> [dir con CVs reales en JSON]
#
# <out> conviene que esté fuera del repo: los PDFs de CVs reales tienen datos personales.
# Los CVs reales (opcionales) siguen la forma de fixtures/*.json; si hay PDFs originales para
# comparar, van en <out>/orig/<nombre del json>.pdf.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
OUT="$(mkdir -p "$1" && cd "$1" && pwd)"
REAL="${2:-}"
TOKENS="$(cd "$HERE/../../.." && pwd)/docs/design/mocks/tokens.css"
cd "$HERE"

step() { printf '\n== %s\n' "$*"; }

step "Imágenes"
docker build -q -t s2-pdf pdf-service >/dev/null
docker build -q -f tools/node/Dockerfile -t s2-tools-node . >/dev/null
docker build -q -f tools/py/Dockerfile -t s2-checks . >/dev/null
docker build -q -f preview/Dockerfile -t s2-preview . >/dev/null

step "HTML de cada CV × variante × tamaño de página (y tokens del papel contra tokens.css)"
rm -rf "$OUT/html" "$OUT/pdf" "$OUT/checks" "$OUT/expected"
node fixtures/build-synthetic.mjs
mounts=(-v "$HERE/fixtures:/fx/syn:ro" -v "$OUT:/out" -v "$TOKENS:/tokens.css:ro")
dirs=(/fx/syn)
if [[ -n "$REAL" ]]; then mounts+=(-v "$(cd "$REAL" && pwd):/fx/real:ro"); dirs+=(/fx/real); fi
docker run --rm "${mounts[@]}" -e TOKENS_CSS=/tokens.css s2-tools-node sh -c "
  node paper-tokens.mjs /tokens.css --check &&
  node render-all.mjs ${dirs[*]} --out /out &&
  node render-breaksweep.mjs /fx/syn/sintetico-es-largo.json --out /out &&
  node -e \"const fs=require('fs'),d='node_modules/geist/dist/fonts/geist-sans/';fs.writeFileSync('/out/fonts.json',JSON.stringify({regular:fs.readFileSync(d+'Geist-Regular.woff2').toString('base64'),semibold:fs.readFileSync(d+'Geist-SemiBold.woff2').toString('base64')}))\""
rm -f "$OUT"/html/sintetico-xss.* "$OUT/expected/sintetico-xss.json"

step "PDFs con el contenedor pdf"
docker rm -f s2-pdf-run >/dev/null 2>&1 || true
docker run -d --name s2-pdf-run -p 127.0.0.1:3092:3002 s2-pdf >/dev/null
trap 'docker rm -f s2-pdf-run >/dev/null 2>&1 || true' EXIT
for _ in $(seq 1 60); do curl -sf 127.0.0.1:3092/healthz >/dev/null && break; sleep 0.5; done
tools/export-all.sh "$OUT" http://127.0.0.1:3092

step "Chequeos de parseo (7 extractores, texto tal cual y NFKC)"
tools/check-all.sh "$OUT"
docker run --rm -v "$OUT:/out" -v "$HERE/tools/py:/work/tools/py:ro" s2-checks sh -c 'python tools/py/pdf_lines.py /out/pdf/*.v2.*.pdf'

step "Vista previa: líneas, saltos de página, actualización y seguridad (Chromium, Firefox, WebKit)"
for m in lines breaks; do
  docker run --rm -v "$OUT:/out" -e OUT_JSON="/out/preview-$m.json" s2-preview node lab.mjs "$m" /out > /dev/null
done
docker run --rm -v "$OUT:/out" -v "$HERE/fixtures:/fx:ro" -e FONTS_JSON=/out/fonts.json -e OUT_JSON=/out/preview-update.json s2-preview node lab.mjs update /fx > /dev/null
docker run --rm -v "$OUT:/out" -v "$HERE/fixtures:/fx:ro" -e OUT_JSON=/out/preview-security.json s2-preview node lab.mjs security /fx > /dev/null
docker run --rm -v "$OUT:/out" -v "$HERE/fixtures:/fx:ro" -e FONTS_JSON=/out/fonts.json -e OUT_JSON=/out/preview-transport.json s2-preview node lab.mjs transport /fx > /dev/null
docker run --rm -v "$OUT:/out" -v "$HERE/preview:/p:ro" s2-tools-node node /p/summarize.mjs /out

step "Listo. Resultados en $OUT (checks/summary.tsv, preview-*.json)"
