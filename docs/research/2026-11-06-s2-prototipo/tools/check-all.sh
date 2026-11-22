#!/usr/bin/env bash
# Corre pdf.js y los chequeos de parseo sobre <out>/pdf/*.pdf (y <out>/orig/*.pdf, los originales como línea de base).
# Deja un JSON por PDF en <out>/checks/ y un resumen en <out>/checks/summary.tsv.
# Uso: tools/check-all.sh <out>
set -euo pipefail
OUT="$(cd "$1" && pwd)"
HERE="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p "$OUT/checks"
docker run --rm -v "$OUT:/out" s2-tools-node sh -c 'node extract-pdfjs.mjs $(ls /out/pdf/*.pdf | grep -v /sweep-) $(ls /out/orig/*.pdf 2>/dev/null)'
docker run --rm -v "$OUT:/out" -v "$HERE/tools/py:/work/tools/py:ro" s2-checks sh -c '
  set -e
  for pdf in /out/pdf/*.pdf; do
    n=$(basename "$pdf" .pdf); cv=${n%%.*}
    [ -e "/out/expected/$cv.json" ] || continue   # p. ej., el barrido de saltos de página
    python tools/py/check.py "$pdf" "/out/expected/$cv.json" --json "/out/checks/$n.json"
  done
  for pdf in /out/orig/*.pdf; do
    [ -e "$pdf" ] || continue
    n=$(basename "$pdf" .pdf); cv=${n%%.*}
    python tools/py/check.py "$pdf" "/out/expected/$cv.original.json" --json "/out/checks/$n.orig.json"
  done
  python tools/py/summarize.py /out/checks > /out/checks/summary.tsv'
column -t -s $'\t' "$OUT/checks/summary.tsv"
