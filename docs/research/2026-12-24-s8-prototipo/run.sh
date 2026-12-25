#!/usr/bin/env bash
# run.sh <carpeta de salida>: repite las mediciones de la nota. BUILD=no usa las imágenes al-s8-* que ya están.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$1"
chmod 777 "$1" # El contenedor escribe con su propio usuario.
out=$(cd "$1" && pwd)
if [ "${BUILD:-yes}" = yes ]; then
  docker build -t al-s8-lab "$here/lab"
  docker build -t al-s8-chrome --target prod "$here/../../../pdf"
fi
lab() {
  docker run --rm --network none --memory 1g --pids-limit 256 --cap-drop ALL \
    -v "$here/lab":/lab/src:ro -v "$here/cvs":/cvs:ro -v "$out":/out al-s8-lab "$@"
}

echo "== CVs"
lab python src/make_cvs.py /cvs /out
"$here/lab/print_html.sh" "$out"
"$here/lab/other_tools.sh" "$out"
lab python src/make_layers.py /out

echo "== Extracción (nota, §3)"
lab python src/score.py /out 5 | tee "$out/extraction.txt"

echo "== Capa de texto (§4)"
lab sh -c 'node src/signals.mjs /out/[01]*.pdf /out/layers/*.pdf; node src/wordlike_check.mjs /out/text/*.pdfjs.txt /out/text/*.own-docx.txt' | tee "$out/text-layer.txt"

echo "== Archivos maliciosos (§5)"
for kind in docx pdf; do
  "$here/lab/hostile.sh" "$kind" 20 >"$out/hostile-$kind.jsonl"
  lab python src/hostile_table.py "/out/hostile-$kind.jsonl" | tee "$out/hostile-$kind.txt"
done

echo "== Aislamiento (§6)"
"$here/lab/isolate.sh" "$out" | tee "$out/isolation.txt"
"$here/lab/shared_container.sh" "$out" | tee "$out/shared-container.txt"
lab sh -c 'python src/big_healthy.py /out/big; for file in ten-dense-pages photo-5mb; do
  node src/isolate.mjs child-limited pdfjs /out/big/$file.pdf 10
  node src/isolate.mjs child-limited own-docx /out/big/$file.docx 10; done' | tee "$out/near-limits.txt"

echo "== Páginas como imagen (§7)"
lab sh -c 'for edge in 1092 1568 2200; do for file in 01-single-column.pdf layers/bad-scan-full.pdf; do
  for library in pdfjs pdfium-wasm; do node src/render.mjs $library /out/$file $edge; done
  python src/render.py /out/$file $edge; done; done' | tee "$out/render.txt"

echo "== Comparador del LLM, sin LLM (§8)"
node "$here/llm/check_compare.mjs" "$out"
