#!/usr/bin/env bash
# Imprime cada <out>/html/*.html con el contenedor `pdf` y deja <out>/pdf/*.pdf.
# Uso: tools/export-all.sh <out> [url del servicio, por defecto http://127.0.0.1:3002]
set -euo pipefail
OUT="$1"; URL="${2:-http://127.0.0.1:3002}"
mkdir -p "$OUT/pdf"
: > "$OUT/pdf/timings.tsv"
for html in "$OUT"/html/*.html; do
  name="$(basename "$html" .html)"
  hdr="$(mktemp)"
  curl -sf -D "$hdr" -H 'content-type: text/html; charset=utf-8' --data-binary "@$html" "$URL/pdf" -o "$OUT/pdf/$name.pdf"
  ms="$(awk -F': ' 'tolower($1)=="x-render-ms"{print $2}' "$hdr" | tr -d '\r')"
  printf '%s\t%s\n' "$name" "$ms" >> "$OUT/pdf/timings.tsv"
  rm -f "$hdr"
done
echo "$(ls "$OUT"/pdf/*.pdf | wc -l | tr -d ' ') PDFs en $OUT/pdf"
