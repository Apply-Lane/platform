#!/usr/bin/env bash
# isolate.sh <carpeta de los CVs>: la misma lectura en el proceso, en un worker y en un proceso hijo. Un contenedor por
# prueba: si el que hace de back muere, se ve como «murió».
set -uo pipefail
here=$(cd "$(dirname "$0")" && pwd)
run() {
  docker run --rm --network none --memory 512m --memory-swap 512m --pids-limit 128 --cap-drop ALL \
    --security-opt no-new-privileges -v "$here":/lab/src:ro -v "$1":/out:ro al-s8-lab \
    sh -c 'python src/hostile.py pdf 1 --generate && node src/isolate.mjs "$0" "$1" "$2" 5 2>/dev/null || echo "$0 $1 $2: murió el proceso que hacía de back (código $?)"' "$2" "$3" "$4"
}
for file in /out/01-single-column.pdf /tmp/hostile/forms-exponential.pdf /tmp/hostile/bomb-2m-texts.pdf /tmp/hostile/pages-5000.pdf; do
  for library in pdfjs pdfium-wasm; do
    for mode in inline worker child child-limited; do run "$1" "$mode" "$library" "$file"; done
  done
done
