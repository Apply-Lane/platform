#!/usr/bin/env bash
# Compila cv.typ con cada fixture (salvo los de la prueba de XSS) en A4 y Letter.
#   alternatives/typst/render.sh <out> <dir de fixtures>...   → <out>/pdf/<cv>.typst.<A4|Letter>.pdf
# Necesita la imagen s2-typst: docker build -f alternatives/typst/Dockerfile -t s2-typst .  (desde la carpeta del prototipo)
# Los directorios de fixtures se montan de solo lectura; nada se copia a la imagen.
set -euo pipefail
OUT="$(mkdir -p "$1/pdf" && cd "$1" && pwd)"; shift
HERE="$(cd "$(dirname "$0")" && pwd)"
mounts=(); i=0
for d in "$@"; do mounts+=(-v "$(cd "$d" && pwd):/in/$i:ro"); i=$((i + 1)); done
docker run --rm --entrypoint sh -v "$HERE:/typst:ro" -v "$OUT:/out" "${mounts[@]}" s2-typst -c '
  set -e
  for f in /in/*/*.json; do
    cv=$(basename "$f" .json)
    case "$cv" in *xss*) continue ;; esac
    for page in A4 Letter; do
      typst compile /typst/cv.typ "/out/pdf/$cv.typst.$page.pdf" --root / --font-path /fonts \
        --ignore-system-fonts --ignore-embedded-fonts --input "data=$f" --input "page=$page"
    done
  done'
ls "$OUT"/pdf/*.typst.*.pdf | wc -l | xargs echo "PDFs de Typst en $OUT/pdf:"
