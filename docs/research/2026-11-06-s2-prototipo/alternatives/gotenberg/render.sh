#!/usr/bin/env bash
# Imprime el HTML v2 del banco principal con Gotenberg (Chromium) y deja los PDFs junto a los de las otras alternativas.
#   alternatives/gotenberg/render.sh <out> <dir de html del banco> [url, por defecto http://127.0.0.1:3003]
#   <dir>/<cv>.v2.<A4|Letter>.html  →  <out>/pdf/<cv>.gotenberg.<A4|Letter>.pdf
#   Solo los CVs con <out>/expected/<cv>.json (copiarlos antes desde el banco principal).
# Levantar Gotenberg antes (imagen fijada por tag; ver el reporte por el digest):
#   docker run -d --name s2-gotenberg -p 127.0.0.1:3003:3000 gotenberg/gotenberg:9.9.3-chromium
#
# Opciones equivalentes a page.pdf() del contenedor `pdf` (pdf-service/server.mjs): preferCSSPageSize,
# printBackground, tagged y outline (en Gotenberg 9: nativeTaggedPdf y nativeBookmarks; los nombres de la 8 dan 400). Márgenes en 0 como el default de Puppeteer: los que valen son los de @page.
set -euo pipefail
OUT="$(mkdir -p "$1/pdf" && cd "$1" && pwd)"; HTML="$2"; URL="${3:-http://127.0.0.1:3003}"
n=0
for html in "$HTML"/*.v2.A4.html "$HTML"/*.v2.Letter.html; do
  name="$(basename "$html" .html)"; cv="${name%%.*}"; page="${name##*.}"
  case "$cv" in *xss*) continue ;; esac
  [ -e "$OUT/expected/$cv.json" ] || continue  # solo los CVs que los chequeos pueden verificar
  curl -sf "$URL/forms/chromium/convert/html" \
    -F "files=@$html;filename=index.html" \
    --form-string preferCssPageSize=true --form-string printBackground=true \
    --form-string nativeTaggedPdf=true --form-string nativeBookmarks=true \
    --form-string marginTop=0 --form-string marginBottom=0 --form-string marginLeft=0 --form-string marginRight=0 \
    -o "$OUT/pdf/$cv.gotenberg.$page.pdf"
  n=$((n + 1))
done
echo "$n PDFs de Gotenberg en $OUT/pdf"
